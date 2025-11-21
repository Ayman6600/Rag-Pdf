"""
Management command to check which PDFs are uploaded and ingest missing ones.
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
from documents.services.gemini_service import GeminiService
from documents.utils import get_chromadb_service

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Check which PDFs are uploaded and ingest any missing ones'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--pdfs-path',
            type=str,
            help='Path to PDFs directory (overrides settings)',
        )
        parser.add_argument(
            '--force',
            action='store_true',
            help='Re-upload all PDFs even if they already exist',
        )
        parser.add_argument(
            '--generate-summaries',
            action='store_true',
            help='Generate summaries for newly uploaded documents',
        )
    
    def handle(self, *args, **options):
        pdfs_path = options.get('pdfs_path') or settings.PDFS_PATH
        force = options.get('force', False)
        generate_summaries = options.get('generate_summaries', False)
        
        self.stdout.write('=' * 60)
        self.stdout.write(self.style.SUCCESS('PDF Upload Checker'))
        self.stdout.write('=' * 60)
        self.stdout.write(f'Scanning directory: {pdfs_path}')
        self.stdout.write('')
        
        try:
            # Initialize services
            pdf_service = PDFService(pdfs_path)
            embedding_service = EmbeddingService()
            chromadb_service = get_chromadb_service()
            
            # Check if Gemini is available for summaries
            gemini_service = None
            if generate_summaries and settings.GEMINI_API_KEY:
                gemini_service = GeminiService(settings.GEMINI_API_KEY)
            elif generate_summaries:
                self.stdout.write(
                    self.style.WARNING('⚠️  GEMINI_API_KEY not set. Skipping summary generation.')
                )
            
            # Find all PDF files
            pdf_files = pdf_service.find_pdf_files()
            
            if not pdf_files:
                self.stdout.write(
                    self.style.WARNING('❌ No PDF files found in the specified directory')
                )
                return
            
            self.stdout.write(f'📄 Found {len(pdf_files)} PDF file(s) in directory')
            self.stdout.write('')
            
            # Get all existing documents from database
            existing_documents = Document.objects.all()  # type: ignore
            existing_ids = set(doc.id for doc in existing_documents)
            
            self.stdout.write(f'📊 Database status:')
            self.stdout.write(f'   Total documents in database: {existing_documents.count()}')
            self.stdout.write('')
            
            # Analyze each PDF
            already_uploaded = []
            missing_pdfs = []
            failed_pdfs = []
            
            for pdf_file in pdf_files:
                try:
                    # Generate document ID from file hash
                    document_id = pdf_service.get_file_hash(pdf_file)
                    
                    if document_id in existing_ids:
                        if force:
                            missing_pdfs.append((pdf_file, document_id))
                            self.stdout.write(
                                self.style.WARNING(f'⚠️  {pdf_file.name} - Will re-upload (--force)')
                            )
                        else:
                            already_uploaded.append((pdf_file.name, document_id))
                            self.stdout.write(
                                self.style.SUCCESS(f'✅ {pdf_file.name} - Already uploaded')
                            )
                    else:
                        missing_pdfs.append((pdf_file, document_id))
                        self.stdout.write(
                            self.style.WARNING(f'❌ {pdf_file.name} - Missing from database')
                        )
                except Exception as e:
                    failed_pdfs.append((pdf_file.name, str(e)))
                    self.stdout.write(
                        self.style.ERROR(f'❌ {pdf_file.name} - Error: {str(e)}')
                    )
            
            self.stdout.write('')
            self.stdout.write('=' * 60)
            self.stdout.write(self.style.SUCCESS('Summary'))
            self.stdout.write('=' * 60)
            self.stdout.write(f'✅ Already uploaded: {len(already_uploaded)}')
            self.stdout.write(f'❌ Missing (need upload): {len(missing_pdfs)}')
            self.stdout.write(f'⚠️  Failed to check: {len(failed_pdfs)}')
            self.stdout.write('')
            
            # If no missing PDFs, we're done
            if not missing_pdfs:
                self.stdout.write(
                    self.style.SUCCESS('🎉 All PDFs are already uploaded!')
                )
                return
            
            # Ask for confirmation if not forcing
            if not force:
                self.stdout.write('')
                self.stdout.write(
                    self.style.WARNING(
                        f'⚠️  {len(missing_pdfs)} PDF(s) need to be uploaded.'
                    )
                )
                self.stdout.write('Starting upload process...')
                self.stdout.write('')
            
            # Process missing PDFs
            uploaded_count = 0
            error_count = 0
            
            for pdf_file, document_id in missing_pdfs:
                try:
                    self.stdout.write(f'📤 Uploading: {pdf_file.name}...')
                    
                    # Extract text and metadata
                    text, doc_info = pdf_service.process_pdf(pdf_file)
                    
                    if not text.strip():
                        self.stdout.write(
                            self.style.WARNING(f'   ⚠️  No text extracted from {pdf_file.name}')
                        )
                        error_count += 1
                        continue
                    
                    # Create or update document
                    if force and document_id in existing_ids:
                        # Update existing document
                        document = Document.objects.get(id=document_id)  # type: ignore
                        document.title = doc_info['title']
                        document.filename = doc_info['filename']
                        document.file_path = str(pdf_file)
                        document.save()
                        
                        # Delete existing chunks
                        DocumentChunk.objects.filter(document=document).delete()  # type: ignore
                        chromadb_service.delete_document_chunks(document_id)
                        
                        self.stdout.write(f'   🔄 Updated existing document')
                    else:
                        # Create new document
                        document = Document.objects.create(  # type: ignore
                            id=document_id,
                            title=doc_info['title'],
                            filename=doc_info['filename'],
                            file_path=str(pdf_file),
                            file_size=pdf_file.stat().st_size,
                        )
                        self.stdout.write(f'   ✅ Created new document')
                    
                    # Split text into chunks
                    chunks = embedding_service.split_text_into_chunks(text)
                    
                    if not chunks:
                        self.stdout.write(
                            self.style.WARNING(f'   ⚠️  No chunks created for {pdf_file.name}')
                        )
                        error_count += 1
                        continue
                    
                    # Save chunks to database
                    for chunk in chunks:
                        DocumentChunk.objects.create(  # type: ignore
                            document=document,
                            chunk_index=chunk['chunk_index'],
                            text=chunk['text'],
                            embedding_id=embedding_service.create_chunk_embedding_id(
                                document_id, chunk['chunk_index']
                            )
                        )
                    
                    # Add chunks to ChromaDB
                    success = chromadb_service.add_document_chunks(document_id, chunks)
                    
                    if not success:
                        self.stdout.write(
                            self.style.WARNING(f'   ⚠️  Failed to add chunks to ChromaDB')
                        )
                    
                    # Generate summary if requested
                    if generate_summaries and gemini_service:
                        try:
                            full_text = " ".join([chunk['text'] for chunk in chunks])
                            summary = gemini_service.generate_summary(
                                full_text,
                                document.title or document.filename,
                                max_length=1000
                            )
                            document.summary = summary
                            document.summary_generated_at = timezone.now()
                            document.save()
                            self.stdout.write(f'   📝 Generated summary')
                        except Exception as e:
                            logger.error(f"Error generating summary: {str(e)}")
                            self.stdout.write(
                                self.style.WARNING(f'   ⚠️  Failed to generate summary: {str(e)}')
                            )
                    
                    uploaded_count += 1
                    self.stdout.write(
                        self.style.SUCCESS(
                            f'   ✅ Successfully uploaded ({len(chunks)} chunks)'
                        )
                    )
                    self.stdout.write('')
                    
                except Exception as e:
                    error_count += 1
                    logger.error(f'Error processing {pdf_file.name}: {str(e)}')
                    self.stdout.write(
                        self.style.ERROR(f'   ❌ Error: {str(e)}')
                    )
                    self.stdout.write('')
            
            # Final summary
            self.stdout.write('')
            self.stdout.write('=' * 60)
            self.stdout.write(self.style.SUCCESS('Upload Complete!'))
            self.stdout.write('=' * 60)
            self.stdout.write(f'✅ Successfully uploaded: {uploaded_count} PDF(s)')
            if error_count > 0:
                self.stdout.write(f'❌ Failed to upload: {error_count} PDF(s)')
            
            # Show ChromaDB stats
            stats = chromadb_service.get_collection_stats()
            self.stdout.write(f'📊 Total chunks in ChromaDB: {stats["total_chunks"]}')
            
            # Show database stats
            total_docs = Document.objects.count()  # type: ignore
            self.stdout.write(f'📊 Total documents in database: {total_docs}')
            
        except Exception as e:
            logger.error(f'Fatal error: {str(e)}')
            self.stdout.write(
                self.style.ERROR(f'❌ Fatal error: {str(e)}')
            )
            raise

