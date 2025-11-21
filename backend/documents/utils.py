"""
Utility functions for document processing.
"""
import os
import logging
from typing import Optional
from django.conf import settings
from .services.chromadb_service import ChromaDBService
from .services.gemini_service import GeminiService

logger = logging.getLogger(__name__)

# Lazy-loaded service instances
_chromadb_service = None
_gemini_service = None


def get_chromadb_service(collection_name: str = "documents") -> ChromaDBService:
    """
    Get or create ChromaDB service instance (cloud or local).
    
    Args:
        collection_name: Name of the ChromaDB collection
        
    Returns:
        ChromaDBService: Initialized ChromaDB service instance
    """
    global _chromadb_service
    
    if _chromadb_service is None:
        chroma_api_key = os.getenv('CHROMA_API_KEY') or getattr(settings, 'CHROMA_API_KEY', None)
        chroma_tenant = os.getenv('CHROMA_TENANT') or getattr(settings, 'CHROMA_TENANT', None)
        chroma_database = os.getenv('CHROMA_DATABASE') or getattr(settings, 'CHROMA_DATABASE', None)

        if chroma_api_key and chroma_tenant and chroma_database:
            # Use ChromaDB Cloud (API)
            _chromadb_service = ChromaDBService(
                collection_name=collection_name,
                api_key=chroma_api_key,
                tenant=chroma_tenant,
                database=chroma_database
            )
            logger.info("Using ChromaDB Cloud (API mode)")
        else:
            # Use local persistent ChromaDB
            chromadb_path = getattr(settings, 'CHROMADB_PATH', 'chroma_db')
            _chromadb_service = ChromaDBService(
                chromadb_path=chromadb_path,
                collection_name=collection_name
            )
            logger.info("Using local ChromaDB (persistent mode)")
    
    return _chromadb_service


def get_gemini_service() -> Optional[GeminiService]:
    """
    Get or create Gemini service instance.
    
    Returns:
        GeminiService: Initialized Gemini service instance, or None if API key not configured
    """
    global _gemini_service
    
    if _gemini_service is None:
        api_key = os.getenv('GEMINI_API_KEY') or getattr(settings, 'GEMINI_API_KEY', None)
        if api_key:
            _gemini_service = GeminiService(api_key)
            logger.info("Gemini service initialized")
        else:
            logger.warning("GEMINI_API_KEY not configured - Gemini features will be disabled")
            return None
    
    return _gemini_service


def process_document(
    file_path: str,
    document_id: str,
    clerk_user_id: Optional[str] = None,
    force: bool = False,
    generate_summary: bool = True
) -> dict:
    """
    Unified function to process a document: extract text, create chunks, add to ChromaDB, and optionally generate summary.
    
    Args:
        file_path: Path to the PDF file
        document_id: Unique document ID (typically file hash)
        clerk_user_id: Optional user ID for user-owned documents
        force: If True, re-process even if document exists
        generate_summary: If True, generate AI summary
        
    Returns:
        dict: Processing result with status, chunks_count, and any errors
    """
    from pathlib import Path
    from django.utils import timezone
    from .models import Document, DocumentChunk
    from .services.pdf_service import PDFService
    from .services.embedding_service import EmbeddingService
    
    result = {
        'success': False,
        'document_id': document_id,
        'chunks_count': 0,
        'chromadb_success': False,
        'chromadb_validated': False,
        'summary_generated': False,
        'errors': [],
        'warnings': []
    }
    
    logger.info(f"[INGESTION] Starting document processing: {document_id} | file: {os.path.basename(file_path)}")
    
    try:
        # Stage 1: Initialize services
        logger.debug(f"[INGESTION] Stage 1: Initializing services for document {document_id}")
        pdf_service = PDFService(os.path.dirname(file_path))
        embedding_service = EmbeddingService()
        chromadb_service = get_chromadb_service()
        gemini_service = get_gemini_service() if generate_summary else None
        logger.info(f"[INGESTION] Services initialized | ChromaDB: {'✓' if chromadb_service else '✗'} | Gemini: {'✓' if gemini_service else '✗'}")
        
        # Stage 2: Check if document exists
        logger.debug(f"[INGESTION] Stage 2: Checking for existing document {document_id}")
        document_exists = Document.objects.filter(id=document_id).exists()
        if document_exists and not force:
            logger.info(f"[INGESTION] Document {document_id} already exists, skipping (use force=True to re-process)")
            result['errors'].append('Document already exists')
            return result
        
        if document_exists and force:
            logger.info(f"[INGESTION] Document {document_id} exists, will re-process (force=True)")
        
        # Stage 3: Extract text and metadata
        logger.debug(f"[INGESTION] Stage 3: Extracting text from PDF {file_path}")
        try:
            text, doc_info = pdf_service.process_pdf(Path(file_path))
            text_length = len(text)
            logger.info(f"[INGESTION] Text extraction complete | Length: {text_length} chars | Title: {doc_info.get('title', 'N/A')}")
        except Exception as extract_error:
            logger.error(f"[INGESTION] Text extraction failed for {document_id}: {str(extract_error)}", exc_info=True)
            result['errors'].append(f'Text extraction failed: {str(extract_error)[:200]}')
            return result
        
        if not text.strip():
            logger.warning(f"[INGESTION] No text extracted from PDF {file_path}")
            result['errors'].append('No text extracted from PDF')
            return result
        
        # Stage 4: Create or update document record
        logger.debug(f"[INGESTION] Stage 4: Creating/updating document record in database")
        document, created = Document.objects.get_or_create(
            id=document_id,
            defaults={
                'title': doc_info.get('title', ''),
                'filename': doc_info.get('filename', os.path.basename(file_path)),
                'file_path': file_path,
                'clerk_user_id': clerk_user_id,
            }
        )
        
        if created:
            logger.info(f"[INGESTION] Created new document record: {document_id}")
        else:
            logger.info(f"[INGESTION] Using existing document record: {document_id}")
        
        if not created and force:
            # Update existing document
            logger.debug(f"[INGESTION] Updating existing document (force=True)")
            document.title = doc_info.get('title', document.title)
            document.filename = doc_info.get('filename', document.filename)
            document.file_path = file_path
            if clerk_user_id:
                document.clerk_user_id = clerk_user_id
            document.save()
            
            # Delete existing chunks
            logger.debug(f"[INGESTION] Deleting existing chunks for re-processing")
            deleted_db_chunks = DocumentChunk.objects.filter(document=document).delete()[0]
            logger.info(f"[INGESTION] Deleted {deleted_db_chunks} existing chunks from database")
            try:
                chromadb_service.delete_document_chunks(document_id)
                logger.info(f"[INGESTION] Deleted existing chunks from ChromaDB")
            except Exception as delete_error:
                logger.warning(f"[INGESTION] Failed to delete ChromaDB chunks: {str(delete_error)}")
                result['warnings'].append(f'Failed to delete existing ChromaDB chunks: {str(delete_error)[:100]}')
        
        # Stage 5: Split text into chunks
        logger.debug(f"[INGESTION] Stage 5: Splitting text into chunks")
        try:
            chunks = embedding_service.split_text_into_chunks(text)
            logger.info(f"[INGESTION] Text chunking complete | Created {len(chunks)} chunks")
        except Exception as chunk_error:
            logger.error(f"[INGESTION] Chunking failed for {document_id}: {str(chunk_error)}", exc_info=True)
            result['errors'].append(f'Chunking failed: {str(chunk_error)[:200]}')
            return result
        
        if not chunks:
            logger.warning(f"[INGESTION] No chunks created from text for {document_id}")
            result['errors'].append('No chunks created from text')
            return result
        
        # Stage 6: Save chunks to database
        logger.debug(f"[INGESTION] Stage 6: Saving chunks to database")
        chunk_objects = []
        try:
            for chunk in chunks:
                chunk_obj = DocumentChunk.objects.create(
                    document=document,
                    chunk_index=chunk['chunk_index'],
                    text=chunk['text'],
                    embedding_id=embedding_service.create_chunk_embedding_id(
                        document_id, chunk['chunk_index']
                    )
                )
                chunk_objects.append(chunk_obj)
            logger.info(f"[INGESTION] Saved {len(chunk_objects)} chunks to database")
        except Exception as db_error:
            logger.error(f"[INGESTION] Failed to save chunks to database: {str(db_error)}", exc_info=True)
            result['errors'].append(f'Database save failed: {str(db_error)[:200]}')
            return result
        
        result['chunks_count'] = len(chunks)
        
        # Stage 7: Add chunks to ChromaDB
        logger.debug(f"[INGESTION] Stage 7: Adding chunks to ChromaDB")
        try:
            chunks_added = chromadb_service.add_document_chunks(document_id, chunks)
            result['chromadb_success'] = chunks_added
            if chunks_added:
                logger.info(f"[INGESTION] Successfully added chunks to ChromaDB")
            else:
                logger.warning(f"[INGESTION] Failed to add chunks to ChromaDB (returned False)")
                result['errors'].append('Failed to add chunks to ChromaDB')
        except Exception as chroma_error:
            logger.error(f"[INGESTION] Error adding chunks to ChromaDB: {str(chroma_error)}", exc_info=True)
            result['errors'].append(f'ChromaDB error: {str(chroma_error)[:100]}')
        
        # Stage 8: Validate ChromaDB ingestion
        logger.debug(f"[INGESTION] Stage 8: Validating ChromaDB ingestion")
        try:
            validation_result = _validate_chromadb_ingestion(chromadb_service, document_id, len(chunks))
            result['chromadb_validated'] = validation_result['valid']
            if validation_result['valid']:
                logger.info(f"[INGESTION] ChromaDB validation passed | Found {validation_result['found_count']}/{len(chunks)} chunks")
            else:
                logger.warning(f"[INGESTION] ChromaDB validation failed | Found {validation_result['found_count']}/{len(chunks)} chunks")
                result['warnings'].append(f'ChromaDB validation: Found {validation_result["found_count"]}/{len(chunks)} chunks')
        except Exception as validation_error:
            logger.warning(f"[INGESTION] ChromaDB validation error: {str(validation_error)}")
            result['warnings'].append(f'Validation error: {str(validation_error)[:100]}')
        
        # Stage 9: Generate summary if requested
        if generate_summary and gemini_service:
            logger.debug(f"[INGESTION] Stage 9: Generating AI summary")
            try:
                full_text = " ".join([chunk['text'] for chunk in chunks])
                summary = gemini_service.generate_summary(
                    full_text,
                    document.title or document.filename,
                    max_length=1000
                )
                if summary and not summary.startswith('Unable to'):
                    document.summary = summary
                    document.summary_generated_at = timezone.now()
                    document.save()
                    result['summary_generated'] = True
                    logger.info(f"[INGESTION] Summary generated successfully | Length: {len(summary)} chars")
                else:
                    logger.warning(f"[INGESTION] Summary generation returned invalid result")
                    result['warnings'].append('Summary generation returned invalid result')
            except Exception as summary_error:
                logger.error(f"[INGESTION] Error generating summary: {str(summary_error)}", exc_info=True)
                result['warnings'].append(f'Summary generation failed: {str(summary_error)[:100]}')
        elif generate_summary and not gemini_service:
            logger.info(f"[INGESTION] Summary generation skipped (Gemini service not available)")
        
        result['success'] = True
        result['document'] = document
        logger.info(f"[INGESTION] Document processing complete: {document_id} | Success: {result['success']} | Chunks: {result['chunks_count']} | ChromaDB: {result['chromadb_success']}")
        
    except Exception as e:
        logger.error(f"[INGESTION] Fatal error processing document {document_id}: {str(e)}", exc_info=True)
        result['errors'].append(f'Processing error: {str(e)[:200]}')
    
    return result


def _validate_chromadb_ingestion(chromadb_service, document_id: str, expected_chunk_count: int) -> dict:
    """
    Validate that chunks were successfully added to ChromaDB.
    
    Args:
        chromadb_service: ChromaDBService instance
        document_id: Document ID to validate
        expected_chunk_count: Expected number of chunks
        
    Returns:
        dict: Validation result with 'valid' boolean and 'found_count'
    """
    try:
        # Query ChromaDB for chunks belonging to this document
        results = chromadb_service.collection.get(
            where={"document_id": document_id}
        )
        
        found_count = len(results.get('ids', []))
        valid = found_count >= expected_chunk_count * 0.9  # Allow 10% tolerance for truncation
        
        return {
            'valid': valid,
            'found_count': found_count,
            'expected_count': expected_chunk_count
        }
    except Exception as e:
        logger.error(f"Error validating ChromaDB ingestion: {str(e)}", exc_info=True)
        return {
            'valid': False,
            'found_count': 0,
            'expected_count': expected_chunk_count,
            'error': str(e)
        }
