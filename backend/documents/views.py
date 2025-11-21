import os
import re
from pathlib import Path
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.http import FileResponse, Http404, JsonResponse
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination

from .models import Document, DocumentChunk, QueryHistory, SearchHistory, Conversation, ChatMessage, Tag
from .serializers import (
    DocumentSerializer, DocumentSummarySerializer, QuerySerializer, 
    QueryResponseSerializer, SearchSerializer, SearchResultSerializer,
    QueryHistorySerializer, SearchHistorySerializer, ConversationSerializer, ChatMessageSerializer,
    TagSerializer
)
from .services.pdf_service import PDFService
from .services.embedding_service import EmbeddingService
from .services.gemini_service import GeminiService
from .utils import get_chromadb_service, get_gemini_service, process_document

import logging
logger = logging.getLogger(__name__)


# Initialize services (lazy initialization for ChromaDB and Gemini to avoid import-time errors)
pdf_service = PDFService(settings.PDFS_PATH)
embedding_service = EmbeddingService()
chromadb_service = None  # Will be initialized on first use
gemini_service = None  # Will be initialized on first use

DOCUMENT_ID_PATTERN = re.compile(r'^[a-f0-9]{32}$', re.IGNORECASE)


def is_valid_document_id(document_id: str) -> bool:
    """
    Validate that a document ID matches the expected MD5 hash format (32 hex characters).
    Rejects obviously invalid IDs like variable names ("failed_chunks").
    """
    if not document_id:
        return False
    return bool(DOCUMENT_ID_PATTERN.match(document_id))

def get_chromadb_service_instance():
    """Get or create ChromaDB service instance (lazy initialization with retry)"""
    global chromadb_service
    if chromadb_service is None:
        max_retries = 2
        last_error = None
        
        for attempt in range(1, max_retries + 1):
            try:
                logger.info(f"[CHROMADB] Initialization attempt {attempt}/{max_retries}...")
                chromadb_service = get_chromadb_service()
                
                # Test the connection by getting collection stats
                try:
                    stats = chromadb_service.get_collection_stats()
                    logger.info(f"[CHROMADB] Service initialized successfully | Chunks: {stats.get('total_chunks', 0)}")
                    break
                except Exception as test_error:
                    logger.warning(f"[CHROMADB] Initialization test failed: {str(test_error)[:200]}")
                    if attempt < max_retries:
                        import time
                        time.sleep(2)
                        continue
                    else:
                        raise test_error
                        
            except Exception as e:
                last_error = e
                logger.error(f"[CHROMADB] Initialization attempt {attempt} failed: {str(e)[:200]}")
                
                if attempt < max_retries:
                    import time
                    wait_time = 2 ** attempt
                    logger.info(f"[CHROMADB] Retrying in {wait_time} seconds...")
                    time.sleep(wait_time)
                else:
                    error_msg = str(last_error)
                    logger.error(f"[CHROMADB] All initialization attempts failed: {error_msg}", exc_info=True)
                    raise Exception(
                        f"ChromaDB initialization failed after {max_retries} attempts. "
                        f"This may be due to:\n"
                        f"  1. Invalid ChromaDB Cloud credentials (CHROMA_API_KEY, CHROMA_TENANT, CHROMA_DATABASE)\n"
                        f"  2. Network connectivity issues\n"
                        f"  3. ChromaDB Cloud service temporarily unavailable\n\n"
                        f"Original error: {error_msg[:500]}"
                    )
    
    return chromadb_service

def get_gemini_service_instance():
    """Get or create Gemini service instance (lazy initialization)"""
    global gemini_service
    if gemini_service is None:
        gemini_service = get_gemini_service()
        if gemini_service is None:
            logger.warning("Gemini service not available - API key not configured")
    return gemini_service


# Health check endpoint
@api_view(['GET'])
def health_check(request):
    """Health check endpoint for monitoring"""
    health_status = {
        'status': 'healthy',
        'database': 'connected',
        'chromadb': 'unknown',
        'chromadb_chunks': 0,
        'gemini_configured': bool(getattr(settings, 'GEMINI_API_KEY', None))
    }
    
    try:
        # Check database connection
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception as e:
        logger.error(f"Health check - Database connection failed: {str(e)}")
        health_status['status'] = 'unhealthy'
        health_status['database'] = 'disconnected'
        health_status['error'] = f'Database error: {str(e)[:200]}'
        return Response(health_status, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    
    # Check ChromaDB (non-blocking - don't fail health check if ChromaDB has issues)
    try:
        chromadb_service = get_chromadb_service_instance()
        stats = chromadb_service.get_collection_stats()
        health_status['chromadb'] = 'connected'
        health_status['chromadb_chunks'] = stats.get('total_chunks', 0)
    except Exception as e:
        logger.warning(f"Health check - ChromaDB check failed (non-critical): {str(e)[:200]}")
        health_status['chromadb'] = 'disconnected'
        health_status['chromadb_warning'] = str(e)[:200]
        # Don't fail health check for ChromaDB issues, just mark it
    
    return Response(health_status)


@api_view(['GET'])
def list_documents(request):
    """List documents - returns all documents (both user's own and public/ingested documents)"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        
        # Show ALL documents: user's own documents + public documents (ingested PDFs)
        if clerk_user_id:
            # Authenticated users see their own documents AND public documents
            from django.db.models import Q
            documents = Document.objects.filter(
                Q(clerk_user_id=clerk_user_id) | Q(clerk_user_id__isnull=True)
            ).order_by('-created_at')  # type: ignore
        else:
            # Unauthenticated users see public documents (where clerk_user_id is None)
            documents = Document.objects.filter(clerk_user_id__isnull=True).order_by('-created_at')  # type: ignore
        
        # Pagination
        paginator = PageNumberPagination()
        paginator.page_size = 20
        result_page = paginator.paginate_queryset(documents, request)
        
        serializer = DocumentSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)
    except Exception as e:
        logger.error(f"Error listing documents: {str(e)}", exc_info=True)
        return Response(
            {'error': 'Failed to list documents'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
def get_document_summary(request, document_id):
    """Get or generate document summary"""
    try:
        document = get_object_or_404(Document, id=document_id)
        
        # If summary already exists and is recent, return it
        if document.summary and document.summary_generated_at:
            return Response({
                'summary': document.summary,
                'generated_at': document.summary_generated_at
            })
        
        # Generate new summary
        if not document.summary:
            # Get document text from chunks
            chunks = DocumentChunk.objects.filter(document=document).order_by('chunk_index')  # type: ignore
            if not chunks.exists():
                return Response(
                    {'error': 'Document not processed yet'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Combine chunks for summary
            full_text = " ".join([chunk.text for chunk in chunks])
            gemini_service_instance = get_gemini_service_instance()
            if gemini_service_instance:
                summary = gemini_service_instance.generate_summary(full_text, document.title or document.filename, max_length=1000)
            else:
                summary = "Summary generation requires Gemini API key configuration."
            
            # Update document
            document.summary = summary
            document.summary_generated_at = timezone.now()
            document.save()
        
        return Response({
            'summary': document.summary,
            'generated_at': document.summary_generated_at
        })
        
    except Document.DoesNotExist:  # type: ignore
        return Response(
            {'error': 'Document not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        logger.error(f"Error getting document summary: {str(e)}")
        return Response(
            {'error': 'Failed to generate summary'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
def query_documents(request):
    """Query documents with AI-powered search"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', 'anonymous')
        
        serializer = QuerySerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        query = serializer.validated_data['query']  # type: ignore
        document_ids = serializer.validated_data.get('document_ids', [])  # type: ignore
        
        # Validate query
        if not query or not query.strip():
            return Response(
                {'error': 'Query cannot be empty'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Only limit search to user's documents if explicitly requested
        search_user_documents_only = request.data.get('user_documents_only', False)
        
        if search_user_documents_only and clerk_user_id and clerk_user_id != 'anonymous':
            user_documents = Document.objects.filter(clerk_user_id=clerk_user_id)  # type: ignore
            document_ids = [doc.id for doc in user_documents]
            logger.info(f"Limiting search to {len(document_ids)} user documents for user {clerk_user_id}")
        elif document_ids:
            logger.info(f"Searching within {len(document_ids)} specified documents")
        else:
            logger.info("Searching across all documents")
            document_ids = None
        
        # Search for relevant chunks
        try:
            chromadb_instance = get_chromadb_service_instance()
            similar_chunks = chromadb_instance.hybrid_search(
                query=query,
                n_results=5,
                top_k=50,
                epsilon=0.02,
                include_tfidf=True,
                document_ids=document_ids,
                unique_citations=True
            )
        except ValueError as chroma_error:
            # Connection/initialization errors
            error_msg = str(chroma_error)
            logger.error(f"[QUERY] ChromaDB connection error: {error_msg}", exc_info=True)
            return Response({
                'error': 'ChromaDB connection failed',
                'details': error_msg[:500],
                'answer': "I couldn't connect to the document search service. Please check the configuration or try again later.",
                'sources': [],
                'query': query
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as chroma_error:
            # Other ChromaDB errors
            error_msg = str(chroma_error)
            logger.error(f"[QUERY] ChromaDB search error: {error_msg}", exc_info=True)
            return Response({
                'error': 'Search service error',
                'details': error_msg[:500],
                'answer': "I couldn't search the documents at this time. Please try again later.",
                'sources': [],
                'query': query
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        if not similar_chunks:
            return Response({
                'answer': "I couldn't find relevant information to answer your question.",
                'sources': [],
                'query': query
            })
        
        # Generate answer using Gemini
        try:
            gemini_service_instance = get_gemini_service_instance()
            if not gemini_service_instance:
                return Response({
                    'error': 'AI service not configured',
                    'answer': "I found relevant documents but couldn't generate an answer. Please configure the Gemini API key.",
                    'sources': [{
                        'document_id': chunk['metadata']['document_id'],
                        'chunk_index': chunk['metadata']['chunk_index'],
                        'text_preview': chunk['text'][:200] + "..." if len(chunk['text']) > 200 else chunk['text'],
                        'score': chunk.get('score', 0)
                    } for chunk in similar_chunks[:5]],
                    'query': query
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            result = gemini_service_instance.search_and_answer(query, similar_chunks)
        except Exception as gemini_error:
            logger.error(f"Gemini service error: {str(gemini_error)}", exc_info=True)
            # Return a fallback response if Gemini fails
            return Response({
                'error': f'AI service error: {str(gemini_error)[:200]}',
                'answer': "I found relevant documents but couldn't generate an answer. Please try again later.",
                'sources': [{
                    'document_id': chunk['metadata']['document_id'],
                    'chunk_index': chunk['metadata']['chunk_index'],
                    'text_preview': chunk['text'][:200] + "..." if len(chunk['text']) > 200 else chunk['text'],
                    'score': chunk.get('score', 0)
                } for chunk in similar_chunks[:5]],
                'query': query
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Augment sources with best-effort page number (1-based) for citations
        augmented_sources = []
        for src in result.get('sources', []):
            try:
                doc_id = src['document_id']
                chunk_idx = src['chunk_index']
                document = Document.objects.get(id=doc_id)  # type: ignore
                
                # Resolve full file path
                if document.file_path.startswith('pdfs/') or document.file_path.startswith('pdfs\\'):
                    relative_path = document.file_path.replace('\\', os.sep).replace('/', os.sep)
                    full_path = os.path.join(settings.BASE_DIR, relative_path)
                else:
                    full_path = document.file_path
                
                # Match full chunk text when possible
                matched_chunk = next((c for c in similar_chunks 
                                      if c['metadata']['document_id'] == doc_id and 
                                         c['metadata']['chunk_index'] == chunk_idx), None)
                chunk_text = matched_chunk['text'] if matched_chunk else src.get('text_preview', '')
                pages = pdf_service.find_text_pages(full_path, chunk_text)
                page = pages[0] if pages else None
                augmented_sources.append({**src, 'page': page})
            except Document.DoesNotExist:  # type: ignore
                augmented_sources.append(src)
            except Exception as e:
                logger.error(f"Error augmenting source with page: {str(e)}")
                augmented_sources.append(src)
        
        # Save query history (non-blocking - don't fail if this errors)
        try:
            QueryHistory.objects.create(  # type: ignore
                clerk_user_id=clerk_user_id,
                query=query,
                response=result.get('answer', ''),
                document_ids=[chunk['metadata']['document_id'] for chunk in similar_chunks]
            )
        except Exception as history_error:
            logger.warning(f"Failed to save query history: {str(history_error)}")
            # Continue - history saving is not critical
        
        return Response({
            'answer': result.get('answer', ''),
            'sources': augmented_sources,
            'query': query
        })
        
    except Exception as e:
        logger.error(f"Error processing query: {str(e)}", exc_info=True)
        import traceback
        error_details = traceback.format_exc()
        logger.error(f"Full traceback: {error_details}")
        return Response(
            {
                'error': 'Failed to process query',
                'message': str(e)[:200] if str(e) else 'Unknown error occurred'
            }, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
def search_documents(request):
    """Search documents with filters and hybrid search"""
    try:
        serializer = SearchSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        query = serializer.validated_data['query']  # type: ignore
        limit = serializer.validated_data['limit']  # type: ignore
        
        # Validate query
        if not query or not query.strip():
            return Response(
                {'error': 'Search query cannot be empty'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if hybrid search is requested
        use_hybrid = request.data.get('hybrid', False)
        use_reranking = request.data.get('rerank', False)
        
        # Get filter parameters
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        tag_ids = request.data.get('tag_ids', [])
        date_from = request.data.get('date_from')
        date_to = request.data.get('date_to')
        min_file_size = request.data.get('min_file_size')
        max_file_size = request.data.get('max_file_size')
        user_documents_only = request.data.get('user_documents_only', False)
        
        # Apply filters to get document IDs
        document_ids = None
        document_queryset = Document.objects.all()  # type: ignore
        
        # Filter by user if requested
        if user_documents_only and clerk_user_id:
            document_queryset = document_queryset.filter(clerk_user_id=clerk_user_id)
        
        # Filter by tags
        if tag_ids:
            document_queryset = document_queryset.filter(tags__id__in=tag_ids).distinct()
        
        # Filter by date range
        if date_from:
            from django.utils.dateparse import parse_datetime
            from datetime import datetime
            try:
                date_from_parsed = parse_datetime(date_from)
                if not date_from_parsed:
                    date_from_parsed = datetime.fromisoformat(date_from.replace('Z', '+00:00'))
                if date_from_parsed:
                    document_queryset = document_queryset.filter(created_at__gte=date_from_parsed)
            except Exception:
                pass
        
        if date_to:
            from django.utils.dateparse import parse_datetime
            from datetime import datetime
            try:
                date_to_parsed = parse_datetime(date_to)
                if not date_to_parsed:
                    date_to_parsed = datetime.fromisoformat(date_to.replace('Z', '+00:00'))
                if date_to_parsed:
                    document_queryset = document_queryset.filter(created_at__lte=date_to_parsed)
            except Exception:
                pass
        
        # Filter by file size
        if min_file_size is not None:
            try:
                min_size = int(min_file_size)
                document_queryset = document_queryset.filter(file_size__gte=min_size)
            except (ValueError, TypeError):
                pass
        
        if max_file_size is not None:
            try:
                max_size = int(max_file_size)
                document_queryset = document_queryset.filter(file_size__lte=max_size)
            except (ValueError, TypeError):
                pass
        
        # Get filtered document IDs
        filtered_document_ids = list(document_queryset.values_list('id', flat=True))
        if filtered_document_ids:
            document_ids = filtered_document_ids
        
        # Search for similar chunks with improved error handling
        try:
            chromadb_instance = get_chromadb_service_instance()
            similar_chunks = chromadb_instance.hybrid_search(
                query=query,
                n_results=limit * 2 if use_reranking else limit,
                top_k=50,
                epsilon=0.02,
                include_tfidf=use_hybrid,
                document_ids=document_ids,
                unique_citations=False
            )
        except ValueError as chroma_error:
            # Connection/initialization errors
            error_msg = str(chroma_error)
            logger.error(f"[SEARCH] ChromaDB connection error: {error_msg}", exc_info=True)
            return Response({
                'error': 'ChromaDB connection failed',
                'details': error_msg[:500],
                'message': 'Unable to connect to ChromaDB. Please check your configuration or try again later.',
                'query': query,
                'results': [],
                'total': 0,
                'hybrid': use_hybrid,
                'reranked': False
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as chroma_error:
            # Other ChromaDB errors
            error_msg = str(chroma_error)
            logger.error(f"[SEARCH] ChromaDB search error: {error_msg}", exc_info=True)
            return Response({
                'error': 'Search service error',
                'details': error_msg[:500],
                'message': 'Failed to perform search. Please try again later.',
                'query': query,
                'results': [],
                'total': 0,
                'hybrid': use_hybrid,
                'reranked': False
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Apply re-ranking if requested
        if use_reranking and similar_chunks:
            try:
                candidates_text = "\n".join([
                    f"[{i+1}] {chunk['text'][:200]}..." 
                    for i, chunk in enumerate(similar_chunks[:10])
                ])
                
                rerank_prompt = f"""
                Query: {query}
                
                Candidate documents:
                {candidates_text}
                
                Please rank these candidates by relevance to the query. 
                Return only a JSON array of indices in order of relevance (most relevant first).
                Example: [1, 3, 2, 5, 4]
                """
                
                try:
                    gemini_service_instance = get_gemini_service_instance()
                    if not gemini_service_instance:
                        logger.warning("Gemini service not available for reranking")
                        # Skip reranking if Gemini is not available
                        similar_chunks = similar_chunks[:limit]
                    else:
                        reranked_indices_json = gemini_service_instance.generate_text(rerank_prompt, max_tokens=100)
                        
                        import json
                        try:
                            reranked_indices = json.loads(reranked_indices_json)
                            reranked_chunks = []
                            for idx in reranked_indices:
                                if 1 <= idx <= len(similar_chunks):
                                    reranked_chunks.append(similar_chunks[idx-1])
                            for i, chunk in enumerate(similar_chunks):
                                if i not in [idx-1 for idx in reranked_indices if 1 <= idx <= len(similar_chunks)]:
                                    reranked_chunks.append(chunk)
                            similar_chunks = reranked_chunks[:limit]
                        except json.JSONDecodeError:
                            logger.warning("Failed to parse rerank JSON, using original order")
                            similar_chunks = similar_chunks[:limit]
                except Exception as gemini_rerank_error:
                    logger.error(f"Gemini rerank error: {str(gemini_rerank_error)}", exc_info=True)
                    similar_chunks = similar_chunks[:limit]
            except Exception as rerank_error:
                logger.error(f"Error during re-ranking: {str(rerank_error)}", exc_info=True)
                similar_chunks = similar_chunks[:limit]
        else:
            similar_chunks = similar_chunks[:limit]
        
        # Format results
        results = []
        for chunk in similar_chunks:
            try:
                document = Document.objects.get(id=chunk['metadata']['document_id'])  # type: ignore
                results.append({
                    'document': DocumentSerializer(document).data,
                    'score': chunk.get('semantic_score', chunk.get('score', 0)),
                    'keyword_score': chunk.get('keyword_score', 0),
                    'tfidf_score': chunk.get('tfidf_score', 0),
                    'chunk_text': chunk['text'],
                    'chunk_index': chunk['metadata']['chunk_index']
                })
            except Document.DoesNotExist:  # type: ignore
                continue
        
        # Save search history if user is authenticated (non-blocking)
        if clerk_user_id:
            try:
                SearchHistory.objects.create(  # type: ignore
                    clerk_user_id=clerk_user_id,
                    search_query=query,
                    results_count=len(results)
                )
                logger.info(f"Saved search history for user {clerk_user_id}: {query}")
            except Exception as history_error:
                logger.warning(f"Failed to save search history: {str(history_error)}")
                # Continue - history saving is not critical
        
        return Response({
            'query': query,
            'results': results,
            'total': len(results),
            'hybrid': use_hybrid,
            'reranked': use_reranking
        })
        
    except Exception as e:
        logger.error(f"Error searching documents: {str(e)}", exc_info=True)
        import traceback
        error_details = traceback.format_exc()
        logger.error(f"Full traceback: {error_details}")
        return Response(
            {
                'error': 'Search failed',
                'message': str(e)[:200] if str(e) else 'Unknown error occurred',
                'query': request.data.get('query', ''),
                'results': [],
                'total': 0
            }, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
def get_document_details(request, document_id):
    """Get document details by ID with access control"""
    try:
        if not is_valid_document_id(document_id):
            logger.warning(f"Invalid document_id received: {document_id}")
            return Response(
                {'error': 'Invalid document ID format'},
                status=status.HTTP_400_BAD_REQUEST
            )

        document = get_object_or_404(Document, id=document_id)
        
        # Access control:
        # - If document has no clerk_user_id (public/ingested), allow access
        # - If document has clerk_user_id, only allow the owner to access it
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if document.clerk_user_id:  # Document is private (has owner)
            if not clerk_user_id or document.clerk_user_id != clerk_user_id:
                logger.warning(f"Access denied: User {clerk_user_id} tried to access document {document_id} owned by {document.clerk_user_id}")
                return Response(
                    {'error': 'Access denied'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
        # If document.clerk_user_id is None/empty, it's a public document - allow access
        
        serializer = DocumentSerializer(document)
        return Response(serializer.data)
    except Document.DoesNotExist:  # type: ignore
        return Response(
            {'error': 'Document not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        logger.error(f"Error getting document details: {str(e)}", exc_info=True)
        return Response(
            {'error': 'Failed to get document details'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
def get_search_history(request):
    """Get user's search history"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        
        logger.info(f"get_search_history called with user_id: {clerk_user_id}, has_auth_header: {bool(auth_header)}")
        
        # If no authenticated user, return empty array
        if not clerk_user_id:
            logger.info("No authenticated user, returning empty history")
            return Response([])
        
        logger.info(f"get_search_history called for user: {clerk_user_id}")
        
        # Get user's search history
        history = SearchHistory.objects.filter(clerk_user_id=clerk_user_id).order_by('-created_at')[:50]  # type: ignore
        logger.info(f"Found {history.count()} search history items for user {clerk_user_id}")
        
        serializer = SearchHistorySerializer(history, many=True)
        return Response(serializer.data)
        
    except Exception as e:
        logger.error(f"Error getting search history: {str(e)}")
        return Response(
            {'error': 'Failed to get search history'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['DELETE'])
def delete_search_history_item(request, history_id):
    """Delete a search history item"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if not clerk_user_id:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        # Get and delete the history item (ensure it belongs to the user)
        history_item = get_object_or_404(SearchHistory, id=history_id, clerk_user_id=clerk_user_id)  # type: ignore
        history_item.delete()
        
        return Response({'message': 'Search history item deleted successfully'})
        
    except SearchHistory.DoesNotExist:  # type: ignore
        return Response(
            {'error': 'History item not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        logger.error(f"Error deleting search history item: {str(e)}")
        return Response(
            {'error': 'Failed to delete search history item'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET', 'HEAD', 'OPTIONS'])
def serve_document_file(request, document_id):
    """Serve PDF file with CORS support and access control"""
    # Handle CORS preflight requests
    if request.method == 'OPTIONS':
        response = Response()
        response['Access-Control-Allow-Origin'] = '*'
        response['Access-Control-Allow-Methods'] = 'GET, HEAD, OPTIONS'
        response['Access-Control-Allow-Headers'] = 'Content-Type, Range'
        response['Access-Control-Expose-Headers'] = 'Content-Length, Content-Range, Accept-Ranges'
        return response
    
    try:
        if not is_valid_document_id(document_id):
            logger.warning(f"Invalid document_id for file request: {document_id}")
            return Response(
                {'error': 'Invalid document ID format'},
                status=status.HTTP_400_BAD_REQUEST
            )

        logger.info(f"Serving document file for ID: {document_id}")
        document = get_object_or_404(Document, id=document_id)
        
        # Access control:
        # - If document has no clerk_user_id (public/ingested), allow access
        # - If document has clerk_user_id, only allow the owner to access it
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if document.clerk_user_id:  # Document is private (has owner)
            if not clerk_user_id or document.clerk_user_id != clerk_user_id:
                logger.warning(f"Access denied: User {clerk_user_id} tried to access document {document_id} owned by {document.clerk_user_id}")
                return Response(
                    {'error': 'Access denied'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
        # If document.clerk_user_id is None/empty, it's a public document - allow access
        
        logger.info(f"Found document: {document.title} with file_path: {document.file_path}")
        
        # Resolve the full file path
        if document.file_path.startswith('pdfs/') or document.file_path.startswith('pdfs\\'):
            relative_path = document.file_path.replace('\\', os.sep).replace('/', os.sep)
            full_path = os.path.join(settings.BASE_DIR, relative_path)
        else:
            full_path = document.file_path
        
        # Check if file exists
        if not os.path.exists(full_path):
            logger.error(f"PDF file not found at path: {full_path}")
            raise Http404("PDF file not found")
        
        # Get file size for better streaming
        file_size = os.path.getsize(full_path)
        
        # Handle range requests for better performance (partial content)
        range_header = request.META.get('HTTP_RANGE', '').strip()
        if range_header:
            range_match = range_header.replace('bytes=', '').split('-')
            start = int(range_match[0]) if range_match[0] else 0
            end = int(range_match[1]) if len(range_match) > 1 and range_match[1] else file_size - 1
            
            if start >= file_size or end >= file_size:
                return Response(status=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)
            
            file_handle = open(full_path, 'rb')
            file_handle.seek(start)
            content = file_handle.read(end - start + 1)
            file_handle.close()
            
            response = Response(content, status=status.HTTP_206_PARTIAL_CONTENT, content_type='application/pdf')
            response['Content-Range'] = f'bytes {start}-{end}/{file_size}'
            response['Content-Length'] = len(content)
        else:
            # Serve full file with streaming for better performance
            file_handle = open(full_path, 'rb')
            response = FileResponse(file_handle, content_type='application/pdf')
            response['Content-Length'] = file_size
        
        response['Content-Disposition'] = f'inline; filename="{document.filename}"'
        response['Accept-Ranges'] = 'bytes'
        response['Cache-Control'] = 'public, max-age=3600'  # Cache for 1 hour
        response['Access-Control-Allow-Origin'] = '*'
        response['Access-Control-Allow-Methods'] = 'GET, HEAD, OPTIONS'
        response['Access-Control-Allow-Headers'] = 'Content-Type, Range'
        response['Access-Control-Expose-Headers'] = 'Content-Length, Content-Range, Accept-Ranges'
        return response
        
    except Document.DoesNotExist:  # type: ignore
        raise Http404("Document not found")
    except Exception as e:
        logger.error(f"Error serving document file: {str(e)}", exc_info=True)
        raise Http404("PDF file not found")


# Chat endpoints
@api_view(['POST'])
def create_chat_conversation(request):
    """Create a new chat conversation"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', 'anonymous')
        title = request.data.get('title')
        conv = Conversation.objects.create(clerk_user_id=clerk_user_id, title=title)  # type: ignore
        return Response({'conversation_id': str(conv.id)}, status=status.HTTP_201_CREATED)
    except Exception as e:
        logger.error(f"Error creating conversation: {str(e)}")
        return Response({'error': 'Failed to create conversation'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
def list_chat_conversations(request):
    """List user's chat conversations"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if not clerk_user_id:
            return Response([])
        convs = Conversation.objects.filter(clerk_user_id=clerk_user_id).order_by('-updated_at')[:50]  # type: ignore
        serializer = ConversationSerializer(convs, many=True)
        return Response(serializer.data)
    except Exception as e:
        logger.error(f"Error listing conversations: {str(e)}")
        return Response({'error': 'Failed to list conversations'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
def get_chat_messages(request, conversation_id):
    """Get messages for a conversation"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        conv = get_object_or_404(Conversation, id=conversation_id)
        
        # Check ownership
        if clerk_user_id and conv.clerk_user_id != clerk_user_id:
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        
        msgs = ChatMessage.objects.filter(conversation=conv).order_by('created_at')  # type: ignore
        serializer = ChatMessageSerializer(msgs, many=True)
        return Response(serializer.data)
    except Conversation.DoesNotExist:  # type: ignore
        return Response({'error': 'Conversation not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error fetching messages: {str(e)}")
        return Response({'error': 'Failed to fetch messages'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def post_chat_message(request, conversation_id):
    """Post a message to a conversation"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', 'anonymous')
        conv = get_object_or_404(Conversation, id=conversation_id)
        
        # Check ownership
        if conv.clerk_user_id != clerk_user_id and clerk_user_id != 'anonymous':
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        
        content = request.data.get('content', '').strip()
        if not content:
            return Response({'error': 'Content is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate content length
        if len(content) > 2000:
            return Response({'error': 'Message too long (max 2000 characters)'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Store user message
        ChatMessage.objects.create(conversation=conv, role='user', content=content, citations=[], document_ids=[])  # type: ignore[attr-defined]
        
        # Retrieval using hybrid search
        search_user_documents_only = request.data.get('user_documents_only', False)
        document_ids = None
        
        if search_user_documents_only and clerk_user_id and clerk_user_id != 'anonymous':
            user_documents = Document.objects.filter(clerk_user_id=clerk_user_id)  # type: ignore
            document_ids = [doc.id for doc in user_documents]
            logger.info(f"Searching within {len(document_ids)} user documents for user {clerk_user_id}")
        else:
            logger.info("Searching across all documents in chat")
        
        similar_chunks = get_chromadb_service_instance().hybrid_search(
            query=content, 
            n_results=5, 
            top_k=50, 
            epsilon=0.02, 
            include_tfidf=True, 
            document_ids=document_ids,
            unique_citations=True
        )
        
        if not similar_chunks:
            fallback_answer = "I couldn't find relevant information to answer your question from the indexed PDFs."
            ChatMessage.objects.create(  # type: ignore[attr-defined]
                conversation=conv,
                role='assistant',
                content=fallback_answer,
                citations=[],
                document_ids=[]
            )
            if not conv.title:
                conv.title = content[:80]
                conv.save()
            return Response({'answer': fallback_answer, 'sources': []})
        
        # Generate answer using Gemini
        gemini_service_instance = get_gemini_service_instance()
        if not gemini_service_instance:
            fallback_answer = "I found relevant documents but couldn't generate an answer. Please configure the Gemini API key."
            ChatMessage.objects.create(  # type: ignore[attr-defined]
                conversation=conv,
                role='assistant',
                content=fallback_answer,
                citations=[],
                document_ids=[]
            )
            if not conv.title:
                conv.title = content[:80]
                conv.save()
            return Response({'answer': fallback_answer, 'sources': []}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        
        result = gemini_service_instance.search_and_answer(content, similar_chunks)
        
        # Augment sources with page numbers
        augmented_sources = []
        for src in result.get('sources', []):
            try:
                doc_id = src['document_id']
                chunk_idx = src['chunk_index']
                document = Document.objects.get(id=doc_id)  # type: ignore
                
                # Resolve full file path
                if document.file_path.startswith('pdfs/') or document.file_path.startswith('pdfs\\'):
                    relative_path = document.file_path.replace('\\', os.sep).replace('/', os.sep)
                    full_path = os.path.join(settings.BASE_DIR, relative_path)
                else:
                    full_path = document.file_path
                
                matched_chunk = next((c for c in similar_chunks 
                                      if c['metadata']['document_id'] == doc_id and 
                                         c['metadata']['chunk_index'] == chunk_idx), None)
                chunk_text = matched_chunk['text'] if matched_chunk else src.get('text_preview', '')
                pages = pdf_service.find_text_pages(full_path, chunk_text)
                page = pages[0] if pages else None
                augmented_sources.append({**src, 'page': page})
            except Exception:
                augmented_sources.append(src)
        
        # Store assistant message
        ChatMessage.objects.create(  # type: ignore[attr-defined]
            conversation=conv,
            role='assistant',
            content=result.get('answer', ''),
            citations=augmented_sources,
            document_ids=[chunk['metadata']['document_id'] for chunk in similar_chunks]
        )
        
        # Update conversation title if empty
        if not conv.title:
            conv.title = content[:80]
            conv.save()
        
        return Response({'answer': result.get('answer', ''), 'sources': augmented_sources})
    except Conversation.DoesNotExist:  # type: ignore
        return Response({'error': 'Conversation not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error posting chat message: {str(e)}")
        return Response({'error': 'Failed to process message'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
def delete_chat_conversation(request, conversation_id):
    """Delete a chat conversation"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if not clerk_user_id:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        conv = get_object_or_404(Conversation, id=conversation_id, clerk_user_id=clerk_user_id)
        conv.delete()
        return Response({'message': 'Conversation deleted successfully'})
    except Conversation.DoesNotExist:  # type: ignore
        return Response({'error': 'Conversation not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error deleting conversation: {str(e)}")
        return Response({'error': 'Failed to delete conversation'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def upload_pdf(request):
    """Upload single or multiple PDF files"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        logger.info(f"Upload request - clerk_user_id: {clerk_user_id}")
        
        if not clerk_user_id:
            return Response(
                {'error': 'Authentication required'}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        # Check if multiple files are being uploaded
        files = request.FILES.getlist('files')  # Multiple files
        if not files:
            files = request.FILES.getlist('file')  # Single file (backward compatibility)
        
        if not files:
            return Response(
                {'error': 'No files provided'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate files
        MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
        MIN_FILE_SIZE = 100 * 1024  # 100KB
        
        for file in files:
            if not file.name.endswith('.pdf'):
                return Response(
                    {'error': f'{file.name}: Only PDF files are allowed'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            if file.size > MAX_FILE_SIZE:
                return Response(
                    {'error': f'{file.name}: File size exceeds 10MB limit'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            if file.size < MIN_FILE_SIZE:
                return Response(
                    {'error': f'{file.name}: File size must be at least 100KB'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        # Process each file
        results = []
        errors = []
        
        # Initialize services once for all files
        pdf_service = PDFService(settings.PDFS_PATH)
        embedding_service = EmbeddingService()
        upload_chromadb_service = get_chromadb_service()
        
        # Get tag IDs from request if provided (apply to all files)
        tag_ids = request.data.get('tag_ids', [])
        if not isinstance(tag_ids, list):
            tag_ids = []
        
        for uploaded_file in files:
            try:
                # Create user-specific directory
                user_pdfs_path = os.path.join(settings.PDFS_PATH, clerk_user_id)
                os.makedirs(user_pdfs_path, exist_ok=True)
                
                # Save file
                file_path = os.path.join(user_pdfs_path, uploaded_file.name)
                
                # Handle duplicate filenames
                counter = 1
                original_name = uploaded_file.name
                name, ext = os.path.splitext(original_name)
                while os.path.exists(file_path):
                    new_name = f"{name}_{counter}{ext}"
                    file_path = os.path.join(user_pdfs_path, new_name)
                    counter += 1
                
                with open(file_path, 'wb+') as destination:
                    for chunk in uploaded_file.chunks():
                        destination.write(chunk)
                
                # Generate document ID from file hash
                document_id = pdf_service.get_file_hash(Path(file_path))
                
                # Check if document already exists
                if Document.objects.filter(id=document_id).exists():  # type: ignore
                    os.remove(file_path)
                    errors.append({
                        'file': uploaded_file.name,
                        'error': 'This document has already been uploaded'
                    })
                    continue
                
                # Use unified processing function for complete document processing
                result = process_document(
                    file_path=file_path,
                    document_id=document_id,
                    clerk_user_id=clerk_user_id,
                    force=False,
                    generate_summary=True
                )
                
                if not result['success']:
                    # Clean up file if processing failed
                    if os.path.exists(file_path):
                        os.remove(file_path)
                    errors.append({
                        'file': uploaded_file.name,
                        'error': '; '.join(result['errors']) if result['errors'] else 'Failed to process document'
                    })
                    continue
                
                # Get the processed document
                document = result['document']
                
                # Update file_size if not set
                if not document.file_size:
                    document.file_size = uploaded_file.size
                    document.save()
                
                # Add tags if provided
                if tag_ids:
                    from .models import Tag
                    tags = Tag.objects.filter(id__in=tag_ids)  # type: ignore
                    document.tags.set(tags)
                
                # Log warnings if ChromaDB or summary failed (non-blocking)
                if not result['chromadb_success']:
                    logger.warning(f"Chunks added to DB but not ChromaDB for document {document_id}")
                
                if not result['summary_generated']:
                    logger.info(f"Summary not generated for document {document_id} (may be retried later)")
                
                # Add to results
                serializer = DocumentSerializer(document)
                results.append(serializer.data)
                
            except Exception as e:
                logger.error(f"Error processing file {uploaded_file.name}: {str(e)}", exc_info=True)
                errors.append({
                    'file': uploaded_file.name,
                    'error': f'Failed to process file: {str(e)[:200]}'
                })
        
        # Return response with detailed information
        response_data = {
            'message': f'Processed {len(results)} file(s)',
            'documents': results,
            'errors': errors if errors else [],
            'success_count': len(results),
            'error_count': len(errors)
        }
        
        if results:
            return Response(response_data, status=status.HTTP_201_CREATED)
        else:
            return Response(response_data, status=status.HTTP_400_BAD_REQUEST)
        
    except Exception as e:
        logger.error(f"Error uploading PDF: {str(e)}")
        return Response(
            {'error': 'Failed to upload PDF'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
def list_user_documents(request):
    """List ALL documents - returns user's own documents + public/ingested documents"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        logger.info(f"List user documents request - clerk_user_id: {clerk_user_id}")
        
        # Get ALL documents: user's own documents + public documents (ingested PDFs)
        from django.db.models import Q
        if clerk_user_id:
            # Authenticated users see their own documents AND public documents
            documents = Document.objects.filter(
                Q(clerk_user_id=clerk_user_id) | Q(clerk_user_id__isnull=True)
            ).order_by('-created_at')  # type: ignore
        else:
            # Unauthenticated users see only public documents
            documents = Document.objects.filter(clerk_user_id__isnull=True).order_by('-created_at')  # type: ignore
        
        logger.info(f"Found {documents.count()} total documents (user: {clerk_user_id})")
        
        # Check if pagination is requested via query parameter
        use_pagination = request.query_params.get('paginate', 'false').lower() == 'true'
        
        if use_pagination:
            # Pagination for better performance (if explicitly requested)
            paginator = PageNumberPagination()
            paginator.page_size = 50
            result_page = paginator.paginate_queryset(documents, request)
            serializer = DocumentSerializer(result_page, many=True)
            return paginator.get_paginated_response(serializer.data)
        else:
            # Return simple array (default behavior for frontend compatibility)
            serializer = DocumentSerializer(documents, many=True)
            return Response(serializer.data)
    except Exception as e:
        logger.error(f"Error listing user documents: {str(e)}", exc_info=True)
        import traceback
        error_details = traceback.format_exc()
        logger.error(f"Full traceback: {error_details}")
        return Response(
            {'error': 'Failed to list documents', 'message': str(e)[:200]}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['DELETE'])
def delete_document(request, document_id):
    """Delete a document and its associated files"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        logger.info(f"Delete document request - clerk_user_id: {clerk_user_id}, document_id: {document_id}")
        
        if not clerk_user_id:
            return Response(
                {'error': 'Authentication required'}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        document = get_object_or_404(Document, id=document_id)
        
        # Check if document belongs to user
        if document.clerk_user_id != clerk_user_id:
            return Response(
                {'error': 'Permission denied'}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Delete associated chunks from database
        DocumentChunk.objects.filter(document=document).delete()
        
        # Delete chunks from ChromaDB
        try:
            delete_service = get_chromadb_service()
            delete_service.delete_document_chunks(document_id)
        except Exception as e:
            logger.error(f"Error deleting document chunks from ChromaDB: {str(e)}")
        
        # Delete file from filesystem
        try:
            if os.path.exists(document.file_path):
                os.remove(document.file_path)
        except Exception as e:
            logger.error(f"Error deleting document file: {str(e)}")
        
        # Delete document record
        document.delete()
        
        return Response(
            {'message': 'Document deleted successfully'}, 
            status=status.HTTP_200_OK
        )
    except Document.DoesNotExist:  # type: ignore
        return Response(
            {'error': 'Document not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        logger.error(f"Error deleting document: {str(e)}")
        return Response(
            {'error': 'Failed to delete document'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


# Tag management endpoints
@api_view(['GET'])
def list_tags(request):
    """List all available tags"""
    try:
        tags = Tag.objects.all().order_by('name')  # type: ignore
        serializer = TagSerializer(tags, many=True)
        return Response(serializer.data)
    except Exception as e:
        logger.error(f"Error listing tags: {str(e)}")
        return Response(
            {'error': 'Failed to list tags'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
def create_tag(request):
    """Create a new tag"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if not clerk_user_id:
            return Response(
                {'error': 'Authentication required'}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        name = request.data.get('name', '').strip()
        color = request.data.get('color', '#3b82f6')
        
        if not name:
            return Response(
                {'error': 'Tag name is required'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate color format
        if not color.startswith('#') or len(color) != 7:
            return Response(
                {'error': 'Invalid color format. Use hex format (e.g., #3b82f6)'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if tag already exists
        if Tag.objects.filter(name__iexact=name).exists():  # type: ignore
            tag = Tag.objects.get(name__iexact=name)  # type: ignore
            serializer = TagSerializer(tag)
            return Response(serializer.data, status=status.HTTP_200_OK)
        
        tag = Tag.objects.create(name=name, color=color)  # type: ignore
        serializer = TagSerializer(tag)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    except Exception as e:
        logger.error(f"Error creating tag: {str(e)}")
        return Response(
            {'error': 'Failed to create tag'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['PUT', 'PATCH'])
def update_document(request, document_id):
    """Update document metadata (title, notes, tags)"""
    try:
        clerk_user_id = getattr(request, 'clerk_user_id', None)
        if not clerk_user_id:
            return Response(
                {'error': 'Authentication required'}, 
                status=status.HTTP_401_UNAUTHORIZED
            )
        
        document = get_object_or_404(Document, id=document_id)
        
        # Check if document belongs to user
        if document.clerk_user_id != clerk_user_id:
            return Response(
                {'error': 'Permission denied'}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Update fields
        if 'title' in request.data:
            document.title = request.data['title']
        
        if 'notes' in request.data:
            document.notes = request.data['notes']
        
        if 'tag_ids' in request.data:
            tag_ids = request.data['tag_ids']
            if isinstance(tag_ids, list):
                tags = Tag.objects.filter(id__in=tag_ids)  # type: ignore
                document.tags.set(tags)
        
        document.save()
        
        serializer = DocumentSerializer(document)
        return Response(serializer.data)
    except Document.DoesNotExist:  # type: ignore
        return Response(
            {'error': 'Document not found'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    except Exception as e:
        logger.error(f"Error updating document: {str(e)}")
        return Response(
            {'error': 'Failed to update document'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
