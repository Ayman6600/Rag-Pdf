"""
Advanced summary generation command with batch processing, retry logic, and progress tracking.
"""
import logging
from django.core.management.base import BaseCommand
from django.conf import settings
from django.utils import timezone
from django.db import transaction, models
from documents.models import Document, DocumentChunk
from documents.utils import get_gemini_service

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Generate summaries for all documents using Gemini AI with advanced features'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--force',
            action='store_true',
            help='Force regeneration of summaries, even if they already exist',
        )
        parser.add_argument(
            '--document-id',
            type=str,
            help='Generate summary for a specific document ID only',
        )
        parser.add_argument(
            '--batch-size',
            type=int,
            default=10,
            help='Number of documents to process in each batch (default: 10)',
        )
        parser.add_argument(
            '--max-length',
            type=int,
            default=1000,
            help='Maximum summary length in characters (default: 1000)',
        )
        parser.add_argument(
            '--retry-failed',
            action='store_true',
            help='Retry generating summaries for documents that previously failed',
        )
        parser.add_argument(
            '--skip-errors',
            action='store_true',
            help='Continue processing even if some documents fail',
        )
    
    def handle(self, *args, **options):
        force = options['force']
        document_id = options.get('document_id')
        batch_size = options.get('batch_size', 10)
        max_length = options.get('max_length', 1000)
        retry_failed = options.get('retry_failed', False)
        skip_errors = options.get('skip_errors', False)
        
        self.stdout.write(
            self.style.SUCCESS('🚀 Starting advanced summary generation...')
        )
        
            # Check if API key is configured
        gemini_service = get_gemini_service()
        if not gemini_service:
                self.stdout.write(
                self.style.ERROR('❌ GEMINI_API_KEY not configured in settings')
                )
                return
            
            # Get documents to process
            if document_id:
            documents = Document.objects.filter(id=document_id)
                if not documents.exists():
                    self.stdout.write(
                    self.style.ERROR(f'❌ Document with ID {document_id} not found')
                    )
                    return
            else:
                if force:
                documents = Document.objects.all()
            elif retry_failed:
                # Documents with no summary or summary that starts with "Unable to"
                documents = Document.objects.filter(
                    models.Q(summary__isnull=True) | 
                    models.Q(summary__startswith='Unable to')
                )
                else:
                documents = Document.objects.filter(summary__isnull=True)
            
            if not documents.exists():
                self.stdout.write(
                self.style.WARNING('⚠️  No documents found to process')
                )
                return
            
        total_docs = documents.count()
        self.stdout.write(f'📄 Found {total_docs} document(s) to process')
        self.stdout.write(f'📦 Batch size: {batch_size}')
        self.stdout.write(f'📏 Max summary length: {max_length} characters')
        self.stdout.write('')
            
        # Process documents in batches
            processed_count = 0
            skipped_count = 0
            error_count = 0
        updated_count = 0
        
        documents_list = list(documents)
        
        for batch_start in range(0, len(documents_list), batch_size):
            batch = documents_list[batch_start:batch_start + batch_size]
            batch_num = (batch_start // batch_size) + 1
            total_batches = (len(documents_list) + batch_size - 1) // batch_size
            
            self.stdout.write(
                f'📦 Processing batch {batch_num}/{total_batches} ({len(batch)} documents)...'
            )
            
            for idx, document in enumerate(batch, 1):
                global_idx = batch_start + idx
                try:
                    # Check if summary already exists
                    if not force and document.summary and not document.summary.startswith('Unable to'):
                        self.stdout.write(
                            f'   ⏭️  [{global_idx}/{total_docs}] Skipping {document.filename} (summary exists)'
                        )
                        skipped_count += 1
                        continue
                    
                    self.stdout.write(
                        f'   📝 [{global_idx}/{total_docs}] Generating summary for {document.filename}...'
                    )
                    
                    # Get document text from chunks
                    chunks = DocumentChunk.objects.filter(
                        document=document
                    ).order_by('chunk_index')
                    
                    if not chunks.exists():
                        self.stdout.write(
                            self.style.WARNING(
                                f'   ⚠️  No chunks found for {document.filename}'
                            )
                        )
                        if not skip_errors:
                            error_count += 1
                        continue
                    
                    # Combine chunks into full text (limit to avoid token limits)
                    chunk_texts = [chunk.text for chunk in chunks]
                    # Limit total text to ~8000 characters to avoid token limits
                    full_text = ' '.join(chunk_texts)
                    if len(full_text) > 8000:
                        full_text = full_text[:8000] + "..."
                    
                    # Generate summary
                    try:
                        summary = gemini_service.generate_summary(
                            full_text,
                            document.title or document.filename,
                            max_length=max_length
                        )
                    
                        if summary and not summary.startswith('Unable to'):
                        # Update document with summary
                            with transaction.atomic():
                        document.summary = summary
                        document.summary_generated_at = timezone.now()
                        document.save()
                        
                        processed_count += 1
                            updated_count += 1
                            self.stdout.write(
                                self.style.SUCCESS(
                                    f'   ✅ Success: Generated {len(summary)} character summary'
                                )
                            )
                        else:
                        self.stdout.write(
                                self.style.WARNING(
                                    f'   ⚠️  Summary generation returned empty or error message'
                                )
                            )
                            if not skip_errors:
                                error_count += 1
                    
                    except Exception as summary_error:
                        error_msg = str(summary_error)
                        logger.error(
                            f'Error generating summary for {document.filename}: {error_msg}',
                            exc_info=True
                        )
                        self.stdout.write(
                            self.style.ERROR(
                                f'   ❌ Error: {error_msg[:100]}'
                            )
                        )
                        if not skip_errors:
                        error_count += 1
                            if not skip_errors and not retry_failed:
                                raise  # Stop on first error unless skip_errors is set
                    
                except Exception as e:
                    error_msg = str(e)
                    error_count += 1
                    logger.error(
                        f'Error processing {document.filename}: {error_msg}',
                        exc_info=True
                    )
                    self.stdout.write(
                        self.style.ERROR(
                            f'   ❌ Fatal error: {error_msg[:100]}'
                        )
                    )
                    if not skip_errors:
                        raise  # Stop on fatal errors unless skip_errors is set
            
            # Brief pause between batches to avoid rate limiting
            if batch_start + batch_size < len(documents_list):
                import time
                time.sleep(1)  # 1 second pause between batches
        
        # Final summary
        self.stdout.write('')
        self.stdout.write('=' * 70)
            self.stdout.write(
            self.style.SUCCESS('📊 Summary Generation Complete!')
        )
        self.stdout.write('=' * 70)
        self.stdout.write(f'✅ Processed: {processed_count} document(s)')
        self.stdout.write(f'📝 Updated: {updated_count} document(s)')
        self.stdout.write(f'⏭️  Skipped: {skipped_count} document(s)')
        self.stdout.write(f'❌ Errors: {error_count} document(s)')
        self.stdout.write('=' * 70)
        
        if error_count > 0 and not skip_errors:
            self.stdout.write(
                self.style.WARNING(
                    '⚠️  Some documents failed. Use --skip-errors to continue on errors.'
                )
            )
