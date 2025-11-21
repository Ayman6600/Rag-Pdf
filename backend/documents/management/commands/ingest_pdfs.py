"""
Advanced PDF ingestion command with improved error handling and progress tracking.
"""
import os
import logging
from pathlib import Path
from django.core.management.base import BaseCommand
from django.conf import settings
from django.utils import timezone
from documents.models import Document, DocumentChunk
from documents.services.pdf_service import PDFService
from documents.services.embedding_service import EmbeddingService
from documents.utils import get_chromadb_service, get_gemini_service, process_document

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Ingest PDFs from the pdfs directory and generate embeddings with advanced error handling'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--force',
            action='store_true',
            help='Force re-ingestion of all PDFs, even if they already exist',
        )
        parser.add_argument(
            '--pdfs-path',
            type=str,
            help='Path to PDFs directory (overrides settings)',
        )
        parser.add_argument(
            '--generate-summaries',
            action='store_true',
            help='Generate AI summaries for documents (requires Gemini API key)',
        )
        parser.add_argument(
            '--skip-chromadb',
            action='store_true',
            help='Skip adding chunks to ChromaDB (useful for testing)',
        )
        parser.add_argument(
            '--max-files',
            type=int,
            help='Maximum number of files to process (for testing)',
        )
    
    def handle(self, *args, **options):
        force = options['force']
        pdfs_path = options.get('pdfs_path') or settings.PDFS_PATH
        generate_summaries = options.get('generate_summaries', False)
        skip_chromadb = options.get('skip_chromadb', False)
        max_files = options.get('max_files')
        
        self.stdout.write(
            self.style.SUCCESS(f'🚀 Starting advanced PDF ingestion from: {pdfs_path}')
        )
        
        # Check services
        try:
            chromadb_service = get_chromadb_service()
            if not skip_chromadb:
                stats = chromadb_service.get_collection_stats()
                self.stdout.write(f'📊 Current ChromaDB chunks: {stats.get("total_chunks", 0)}')
        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'❌ ChromaDB initialization failed: {str(e)}')
            )
            if not skip_chromadb:
                return
        
        gemini_service = get_gemini_service()
        if generate_summaries and not gemini_service:
            self.stdout.write(
                self.style.WARNING('⚠️  Gemini API key not configured - summaries will be skipped')
            )
            generate_summaries = False
        
        try:
            # Initialize services
            pdf_service = PDFService(pdfs_path)
            
            # Find PDF files
            pdf_files = pdf_service.find_pdf_files()
            
            if not pdf_files:
                self.stdout.write(
                    self.style.WARNING('⚠️  No PDF files found in the specified directory')
                )
                return
            
            # Limit files if specified
            if max_files:
                pdf_files = pdf_files[:max_files]
                self.stdout.write(f'📝 Processing first {max_files} files (limited)')
            
            total_files = len(pdf_files)
            self.stdout.write(f'📄 Found {total_files} PDF file(s) to process')
            self.stdout.write('')
            
            # Process each PDF
            processed_count = 0
            skipped_count = 0
            error_count = 0
            total_chunks = 0
            summaries_generated = 0
            chromadb_success_count = 0
            chromadb_validated_count = 0
            warnings_count = 0
            
            # Progress tracking
            start_time = timezone.now()
            
            for idx, pdf_file in enumerate(pdf_files, 1):
                try:
                    # Generate document ID from file hash
                    document_id = pdf_service.get_file_hash(pdf_file)
                    
                    # Check if document already exists
                    if not force and Document.objects.filter(id=document_id).exists():
                        self.stdout.write(
                            f'⏭️  [{idx}/{total_files}] Skipping {pdf_file.name} (already exists)'
                        )
                        skipped_count += 1
                        continue
                    
                    # Progress indicator
                    progress_pct = (idx / total_files) * 100
                    elapsed = (timezone.now() - start_time).total_seconds()
                    if idx > 1:
                        avg_time_per_file = elapsed / (idx - 1)
                        remaining_files = total_files - idx
                        estimated_remaining = avg_time_per_file * remaining_files
                        eta_minutes = int(estimated_remaining // 60)
                        eta_seconds = int(estimated_remaining % 60)
                        self.stdout.write(
                            f'📖 [{idx}/{total_files}] ({progress_pct:.1f}%) Processing {pdf_file.name}... [ETA: {eta_minutes}m {eta_seconds}s]'
                        )
                    else:
                        self.stdout.write(
                            f'📖 [{idx}/{total_files}] ({progress_pct:.1f}%) Processing {pdf_file.name}...'
                        )
                    
                    # Use unified processing function
                    result = process_document(
                        file_path=str(pdf_file),
                        document_id=document_id,
                        clerk_user_id=None,  # Public documents
                        force=force,
                        generate_summary=generate_summaries
                    )
                    
                    if result['success']:
                        processed_count += 1
                        total_chunks += result['chunks_count']
                        
                        # Track ChromaDB success
                        if result.get('chromadb_success'):
                            chromadb_success_count += 1
                        
                        # Track validation
                        if result.get('chromadb_validated'):
                            chromadb_validated_count += 1
                        
                        # Track warnings
                        if result.get('warnings'):
                            warnings_count += len(result['warnings'])
                        
                        status_icons = []
                        if result.get('chromadb_success'):
                            if result.get('chromadb_validated'):
                                status_icons.append('✅ ChromaDB (validated)')
                            else:
                                status_icons.append('✅ ChromaDB')
                        else:
                            status_icons.append('⚠️  ChromaDB (failed)')
                        
                        if result.get('summary_generated'):
                            status_icons.append('📝 Summary')
                            summaries_generated += 1
                        
                        self.stdout.write(
                            self.style.SUCCESS(
                                f'   ✅ Success: {result["chunks_count"]} chunks | {" | ".join(status_icons)}'
                            )
                        )
                        
                        if result.get('errors'):
                            for error in result['errors']:
                                self.stdout.write(
                                    self.style.WARNING(f'   ⚠️  Error: {error}')
                                )
                        
                        if result.get('warnings'):
                            for warning in result['warnings']:
                                self.stdout.write(
                                    self.style.WARNING(f'   ⚠️  Warning: {warning}')
                                )
                    else:
                        error_count += 1
                        self.stdout.write(
                            self.style.ERROR(f'   ❌ Failed: {"; ".join(result.get("errors", ["Unknown error"]))}')
                        )
                    
                except Exception as e:
                    error_count += 1
                    logger.error(f'Error processing {pdf_file.name}: {str(e)}', exc_info=True)
                    self.stdout.write(
                        self.style.ERROR(f'   ❌ Error processing {pdf_file.name}: {str(e)[:100]}')
                    )
            
            # Final summary
            total_time = (timezone.now() - start_time).total_seconds()
            minutes = int(total_time // 60)
            seconds = int(total_time % 60)
            
            self.stdout.write('')
            self.stdout.write('=' * 70)
            self.stdout.write(
                self.style.SUCCESS('📊 PDF Ingestion Complete!')
            )
            self.stdout.write('=' * 70)
            self.stdout.write(f'✅ Processed: {processed_count} file(s)')
            self.stdout.write(f'⏭️  Skipped: {skipped_count} file(s)')
            self.stdout.write(f'❌ Errors: {error_count} file(s)')
            self.stdout.write(f'📦 Total chunks created: {total_chunks}')
            
            if processed_count > 0:
                avg_chunks = total_chunks / processed_count
                self.stdout.write(f'📊 Average chunks per document: {avg_chunks:.1f}')
            
            if chromadb_success_count > 0:
                chromadb_success_rate = (chromadb_success_count / processed_count) * 100 if processed_count > 0 else 0
                self.stdout.write(f'🗄️  ChromaDB success: {chromadb_success_count}/{processed_count} ({chromadb_success_rate:.1f}%)')
            
            if chromadb_validated_count > 0:
                validation_rate = (chromadb_validated_count / processed_count) * 100 if processed_count > 0 else 0
                self.stdout.write(f'✓ ChromaDB validated: {chromadb_validated_count}/{processed_count} ({validation_rate:.1f}%)')
            
            if warnings_count > 0:
                self.stdout.write(
                    self.style.WARNING(f'⚠️  Total warnings: {warnings_count}')
                )
            
            if generate_summaries:
                summary_rate = (summaries_generated / processed_count) * 100 if processed_count > 0 else 0
                self.stdout.write(f'📝 Summaries generated: {summaries_generated}/{processed_count} ({summary_rate:.1f}%)')
            
            if not skip_chromadb:
                try:
                    stats = chromadb_service.get_collection_stats()
                    self.stdout.write(f'🗄️  Total chunks in ChromaDB: {stats.get("total_chunks", 0)}')
                except Exception as e:
                    self.stdout.write(
                        self.style.WARNING(f'⚠️  Could not get ChromaDB stats: {str(e)}')
                    )
            
            self.stdout.write(f'⏱️  Total time: {minutes}m {seconds}s')
            if processed_count > 0:
                avg_time = total_time / processed_count
                self.stdout.write(f'⏱️  Average time per file: {avg_time:.1f}s')
            
            self.stdout.write('=' * 70)
            
        except Exception as e:
            logger.error(f'Fatal error during PDF ingestion: {str(e)}', exc_info=True)
            self.stdout.write(
                self.style.ERROR(f'❌ Fatal error: {str(e)}')
            )
            raise
