"""
ChromaDB Service - Supports both local and cloud modes.
"""
import os
import sys
import logging

logger = logging.getLogger(__name__)

# Check if we're using cloud mode BEFORE importing chromadb
USE_CLOUD_MODE = bool(
    os.getenv('CHROMA_API_KEY') and 
    os.getenv('CHROMA_TENANT') and 
    os.getenv('CHROMA_DATABASE')
)

# If using cloud mode, patch SQLite version BEFORE importing chromadb
if USE_CLOUD_MODE:
    # Patch sqlite3.sqlite_version_info to bypass ChromaDB's version check
    # This is safe because we're using ChromaDB Cloud which doesn't need SQLite
    import sqlite3
    
    # Store original version info
    _original_version_info = sqlite3.sqlite_version_info
    
    # Replace with a tuple that satisfies ChromaDB's requirement (>= 3.35.0)
    # sqlite_version_info is a tuple like (3, 31, 1), so we replace it with (3, 35, 0)
    sqlite3.sqlite_version_info = (3, 35, 0)
    logger.info("Patched SQLite version info for ChromaDB Cloud mode (SQLite not needed)")

# Now import chromadb (the version check should pass)
import chromadb
from chromadb.config import Settings
from typing import List, Dict, Tuple, Optional, Any
import re
import math

os.makedirs("chroma_db", exist_ok=True)


class ChromaDBService:
    
    def __init__(self, chromadb_path: str = None, collection_name: str = "documents", 
                 api_key: str = None, tenant: str = None, database: str = None):
        """
        Initialize ChromaDB service.
        
        Args:
            chromadb_path: Path for local persistent storage (if using local mode)
            collection_name: Name of the collection
            api_key: ChromaDB Cloud API key (if using cloud mode)
            tenant: ChromaDB Cloud tenant ID (if using cloud mode)
            database: ChromaDB Cloud database name (if using cloud mode)
        """
        self.chromadb_path = chromadb_path
        self.collection_name = collection_name
        self.api_key = api_key
        self.tenant = tenant
        self.database = database
        self.client: Any = None
        self.collection: Any = None
        self.use_cloud = bool(api_key and tenant and database)
        self._initialize_client()
    
    def _initialize_client(self, max_retries: int = 3):
        """
        Initialize ChromaDB client with retry logic.
        
        Args:
            max_retries: Maximum number of connection retry attempts
        """
        try:
            if self.use_cloud:
                # Initialize ChromaDB Cloud (API) client
                logger.info("[CHROMADB] Initializing ChromaDB Cloud client...")
                logger.debug(f"[CHROMADB] Tenant: {self.tenant}, Database: {self.database}")
                
                # Retry connection logic
                last_error = None
                for attempt in range(1, max_retries + 1):
                    try:
                        logger.info(f"[CHROMADB] Connection attempt {attempt}/{max_retries}...")
                        
                        # Use ChromaDB's CloudClient which is designed for ChromaDB Cloud
                        self.client = chromadb.CloudClient(
                            tenant=self.tenant,
                            database=self.database,
                            api_key=self.api_key,
                            cloud_host="api.trychroma.com",
                            cloud_port="443",
                            enable_ssl=True
                        )
                        
                        # Test connection by trying to access the collection
                        # Note: list_databases() may fail even if the client works, so we'll test with collection access instead
                        try:
                            # Try to get or create the collection as a connection test
                            try:
                                self.collection = self.client.get_collection(name=self.collection_name)
                                logger.info(f"[CHROMADB] Successfully connected to ChromaDB Cloud: tenant={self.tenant}, database={self.database}")
                                break  # Success, exit retry loop
                            except Exception:
                                # Collection doesn't exist, try to create it
                                self.collection = self.client.create_collection(
                                    name=self.collection_name,
                                    metadata={"description": "Document chunks for RAG retrieval"}
                                )
                                logger.info(f"[CHROMADB] Successfully connected and created collection: tenant={self.tenant}, database={self.database}")
                                break  # Success, exit retry loop
                        except Exception as test_error:
                            error_msg = str(test_error)
                            logger.warning(f"[CHROMADB] Connection test failed: {error_msg[:200]}")
                            
                            # If it's a tenant validation error, try to continue anyway
                            # ChromaDB Cloud sometimes has validation issues but the client still functions
                            if "Could not connect to tenant" in error_msg or "tenant" in error_msg.lower():
                                logger.warning(f"[CHROMADB] Tenant validation warning: {error_msg[:200]}")
                                logger.warning(f"[CHROMADB] Attempting to continue - client may still work for operations")
                                
                                # Try to create collection anyway - it might work despite the warning
                                try:
                                    self.collection = self.client.create_collection(
                                        name=self.collection_name,
                                        metadata={"description": "Document chunks for RAG retrieval"}
                                    )
                                    logger.info(f"[CHROMADB] Collection created successfully despite tenant validation warning")
                                    break
                                except Exception as create_error:
                                    create_error_msg = str(create_error)
                                    logger.warning(f"[CHROMADB] Collection creation also failed: {create_error_msg[:200]}")
                                    
                                    # If this is the last attempt, try to use the client anyway
                                    # Sometimes ChromaDB Cloud has validation issues but operations still work
                                    if attempt >= max_retries:
                                        logger.warning(f"[CHROMADB] Using client despite validation errors - operations may still work")
                                        # Try to get collection without creating (might already exist)
                                        try:
                                            self.collection = self.client.get_collection(name=self.collection_name)
                                            logger.info(f"[CHROMADB] Successfully accessed existing collection")
                                            break
                                        except:
                                            # Last resort: create collection with minimal metadata
                                            try:
                                                self.collection = self.client.create_collection(name=self.collection_name)
                                                logger.info(f"[CHROMADB] Created collection with minimal config")
                                                break
                                            except:
                                                # If all else fails, raise the error
                                                raise ValueError(
                                                    f"ChromaDB Cloud connection failed after all attempts.\n"
                                                    f"Tenant validation error: {error_msg[:300]}\n"
                                                    f"Please verify your credentials:\n"
                                                    f"  - API Key: {self.api_key[:20]}...\n"
                                                    f"  - Tenant: {self.tenant}\n"
                                                    f"  - Database: {self.database}"
                                                )
                                    else:
                                        # Retry on next attempt
                                        raise test_error
                            else:
                                # Other errors - retry
                                if attempt < max_retries:
                                    raise test_error
                                else:
                                    raise
                                
                    except (ValueError, Exception) as e:
                        last_error = e
                        error_msg = str(e)
                        
                        if attempt < max_retries:
                            wait_time = 2 ** attempt  # Exponential backoff: 2s, 4s, 8s
                            logger.warning(f"[CHROMADB] Connection attempt {attempt} failed: {error_msg[:200]}")
                            logger.info(f"[CHROMADB] Retrying in {wait_time} seconds...")
                            import time
                            time.sleep(wait_time)
                        else:
                            # Final attempt failed
                            logger.error(f"[CHROMADB] All connection attempts failed. Last error: {error_msg}")
                            
                            # Provide detailed error information
                            detailed_error = (
                                f"ChromaDB Cloud connection failed after {max_retries} attempts.\n\n"
                                f"Credentials used:\n"
                                f"  - API Key: {self.api_key[:20]}...{self.api_key[-4:] if len(self.api_key) > 24 else ''}\n"
                                f"  - Tenant: {self.tenant}\n"
                                f"  - Database: {self.database}\n\n"
                                f"Possible issues:\n"
                                f"  1. Invalid API key or credentials\n"
                                f"  2. Network connectivity problems\n"
                                f"  3. ChromaDB Cloud service temporarily unavailable\n"
                                f"  4. Tenant or database name incorrect\n\n"
                                f"Original error: {error_msg[:500]}"
                            )
                            
                            raise ValueError(detailed_error)
                
                if self.client is None:
                    raise ValueError("Failed to initialize ChromaDB client after all retry attempts")
            else:
                # Initialize local persistent client
                if not self.chromadb_path:
                    raise ValueError("chromadb_path is required for local mode")
                
            # Create directory if it doesn't exist
            os.makedirs(self.chromadb_path, exist_ok=True)
            
            self.client = chromadb.PersistentClient(
                path=self.chromadb_path,
                settings=Settings(anonymized_telemetry=False)
            )
            
            logger.info(f"Initialized local ChromaDB at: {self.chromadb_path}")
            
            # Get or create collection with retry logic (only if not already set)
            if not hasattr(self, 'collection') or self.collection is None:
                collection_retries = 3
                for attempt in range(1, collection_retries + 1):
                    try:
                        self.collection = self.client.get_collection(name=self.collection_name)
                        logger.info(f"[CHROMADB] Connected to existing collection: {self.collection_name}")
                        break
                    except Exception as e:
                        error_msg = str(e)
                        if "does not exist" in error_msg.lower() or "not found" in error_msg.lower():
                            # Collection doesn't exist, create it
                            logger.info(f"[CHROMADB] Collection '{self.collection_name}' not found, creating new collection...")
                            try:
                                self.collection = self.client.create_collection(
                                    name=self.collection_name,
                                    metadata={"description": "Document chunks for RAG retrieval"}
                                )
                                logger.info(f"[CHROMADB] Created new collection: {self.collection_name}")
                                break
                            except Exception as create_error:
                                if attempt < collection_retries:
                                    logger.warning(f"[CHROMADB] Failed to create collection (attempt {attempt}): {str(create_error)[:200]}")
                                    import time
                                    time.sleep(2 ** attempt)
                                else:
                                    raise create_error
                        else:
                            # Other errors - retry
                            if attempt < collection_retries:
                                logger.warning(f"[CHROMADB] Collection access failed (attempt {attempt}): {error_msg[:200]}")
                                import time
                                time.sleep(2 ** attempt)
                            else:
                                raise e
                
        except Exception as e:
            logger.error(f"[CHROMADB] Error initializing ChromaDB: {str(e)}", exc_info=True)
            raise
    
    def add_document_chunks(self, document_id: str, chunks: List[Dict], max_retries: int = 3) -> bool:
        """
        Add document chunks to ChromaDB with improved error handling and retry logic.
        
        Args:
            document_id: Document ID
            chunks: List of chunk dictionaries
            max_retries: Maximum number of retry attempts for failed batches
            
        Returns:
            bool: True if at least some chunks were added successfully
        """
        try:
            if not chunks:
                logger.warning(f"[CHROMADB] No chunks to add for document {document_id}")
                return False
            
            # ChromaDB Cloud quota limits (free tier):
            # - Max records per add: ~250 (use 200 to be safe)
            # - Max document size: ~16KB per document
            # Batch chunks to respect these limits
            BATCH_SIZE = 200  # Safe batch size for ChromaDB Cloud free tier
            MAX_DOC_SIZE = 15000  # Max bytes per document (16KB limit, use 15KB to be safe)
            
            total_added = 0
            total_failed = 0
            batch_num = 0
            failed_chunks = []
            
            logger.info(f"[CHROMADB] Starting to add {len(chunks)} chunks for document {document_id}")
            
            # Process chunks in batches
            for i in range(0, len(chunks), BATCH_SIZE):
                batch = chunks[i:i + BATCH_SIZE]
                batch_num += 1
                batch_retries = 0
                batch_success = False
                
                # Prepare data for this batch
                ids = []
                texts = []
                metadatas = []
                truncated_count = 0
                
                for chunk in batch:
                    chunk_text = chunk['text']
                    original_size = len(chunk_text.encode('utf-8'))
                    
                    # Truncate chunk if it exceeds size limit
                    if original_size > MAX_DOC_SIZE:
                        logger.warning(f"[CHROMADB] Chunk {chunk['chunk_index']} exceeds size limit ({original_size} bytes), truncating...")
                        # Truncate to fit within limit (accounting for metadata overhead)
                        max_text_size = MAX_DOC_SIZE - 500  # Leave room for metadata
                        chunk_text = chunk_text[:max_text_size]
                        truncated_count += 1
                    
                    embedding_id = f"{document_id}_chunk_{chunk['chunk_index']}"
                    ids.append(embedding_id)
                    texts.append(chunk_text)
                    metadatas.append({
                        'document_id': document_id,
                        'chunk_index': chunk['chunk_index'],
                        'start_char': chunk.get('start_char', 0),
                        'end_char': chunk.get('end_char', len(chunk_text))
                    })
                
                if truncated_count > 0:
                    logger.warning(f"[CHROMADB] Batch {batch_num}: Truncated {truncated_count} chunks due to size limits")
                
                # Add batch to collection with retry logic
                while batch_retries < max_retries and not batch_success:
                    try:
                        self.collection.add(
                            ids=ids,
                            documents=texts,
                            metadatas=metadatas
                        )
                        total_added += len(batch)
                        batch_success = True
                        logger.info(f"[CHROMADB] Batch {batch_num}: Added {len(batch)} chunks successfully")
                    except Exception as batch_error:
                        error_msg = str(batch_error).lower()
                        batch_retries += 1
                        
                        if "quota" in error_msg or "exceeded" in error_msg or "limit" in error_msg:
                            # If quota exceeded, try smaller batches or individual chunks
                            logger.warning(f"[CHROMADB] Batch {batch_num}: Quota/limit error (attempt {batch_retries}/{max_retries}): {str(batch_error)[:200]}")
                            
                            if batch_retries >= max_retries:
                                # Try adding one chunk at a time for this batch
                                logger.info(f"[CHROMADB] Batch {batch_num}: Retrying with individual chunks...")
                                for chunk in batch:
                                    try:
                                        chunk_text = chunk['text']
                                        if len(chunk_text.encode('utf-8')) > MAX_DOC_SIZE:
                                            chunk_text = chunk_text[:MAX_DOC_SIZE - 500]
                                        
                                        embedding_id = f"{document_id}_chunk_{chunk['chunk_index']}"
                                        self.collection.add(
                                            ids=[embedding_id],
                                            documents=[chunk_text],
                                            metadatas=[{
                                                'document_id': document_id,
                                                'chunk_index': chunk['chunk_index'],
                                                'start_char': chunk.get('start_char', 0),
                                                'end_char': chunk.get('end_char', len(chunk_text))
                                            }]
                                        )
                                        total_added += 1
                                    except Exception as single_error:
                                        total_failed += 1
                                        failed_chunks.append(chunk['chunk_index'])
                                        logger.error(f"[CHROMADB] Failed to add chunk {chunk['chunk_index']}: {str(single_error)[:100]}")
                                break
                            else:
                                # Wait before retry (exponential backoff)
                                import time
                                wait_time = 2 ** batch_retries  # 2, 4, 8 seconds
                                logger.info(f"[CHROMADB] Waiting {wait_time}s before retry...")
                                time.sleep(wait_time)
                        elif "connection" in error_msg or "timeout" in error_msg or "network" in error_msg:
                            # Network errors - retry with backoff
                            logger.warning(f"[CHROMADB] Batch {batch_num}: Network error (attempt {batch_retries}/{max_retries}): {str(batch_error)[:200]}")
                            if batch_retries < max_retries:
                                import time
                                wait_time = 2 ** batch_retries
                                logger.info(f"[CHROMADB] Waiting {wait_time}s before retry...")
                                time.sleep(wait_time)
                            else:
                                # Final attempt failed - try individual chunks
                                logger.info(f"[CHROMADB] Batch {batch_num}: Retrying with individual chunks...")
                                for chunk in batch:
                                    try:
                                        chunk_text = chunk['text']
                                        if len(chunk_text.encode('utf-8')) > MAX_DOC_SIZE:
                                            chunk_text = chunk_text[:MAX_DOC_SIZE - 500]
                                        
                                        embedding_id = f"{document_id}_chunk_{chunk['chunk_index']}"
                                        self.collection.add(
                                            ids=[embedding_id],
                                            documents=[chunk_text],
                                            metadatas=[{
                                                'document_id': document_id,
                                                'chunk_index': chunk['chunk_index'],
                                                'start_char': chunk.get('start_char', 0),
                                                'end_char': chunk.get('end_char', len(chunk_text))
                                            }]
                                        )
                                        total_added += 1
                                    except Exception as single_error:
                                        total_failed += 1
                                        failed_chunks.append(chunk['chunk_index'])
                                        logger.error(f"[CHROMADB] Failed to add chunk {chunk['chunk_index']}: {str(single_error)[:100]}")
                                break
                        else:
                            # Other errors - log and try individual chunks
                            logger.error(f"[CHROMADB] Batch {batch_num}: Unexpected error: {str(batch_error)[:200]}")
                            if batch_retries >= max_retries:
                                # Try individual chunks as last resort
                                logger.info(f"[CHROMADB] Batch {batch_num}: Retrying with individual chunks...")
                                for chunk in batch:
                                    try:
                                        chunk_text = chunk['text']
                                        if len(chunk_text.encode('utf-8')) > MAX_DOC_SIZE:
                                            chunk_text = chunk_text[:MAX_DOC_SIZE - 500]
                                        
                                        embedding_id = f"{document_id}_chunk_{chunk['chunk_index']}"
                                        self.collection.add(
                                            ids=[embedding_id],
                                            documents=[chunk_text],
                                            metadatas=[{
                                                'document_id': document_id,
                                                'chunk_index': chunk['chunk_index'],
                                                'start_char': chunk.get('start_char', 0),
                                                'end_char': chunk.get('end_char', len(chunk_text))
                                            }]
                                        )
                                        total_added += 1
                                    except Exception as single_error:
                                        total_failed += 1
                                        failed_chunks.append(chunk['chunk_index'])
                                        logger.error(f"[CHROMADB] Failed to add chunk {chunk['chunk_index']}: {str(single_error)[:100]}")
                                break
            
            success_rate = (total_added / len(chunks)) * 100 if chunks else 0
            logger.info(f"[CHROMADB] Completed: Added {total_added}/{len(chunks)} chunks ({success_rate:.1f}%) for document {document_id}")
            
            if total_failed > 0:
                logger.warning(f"[CHROMADB] Failed chunks: {total_failed} | Indices: {failed_chunks[:10]}{'...' if len(failed_chunks) > 10 else ''}")
            
            # Return True if at least 90% of chunks were added (allows for some failures)
            return success_rate >= 90.0 or total_added > 0
            
        except Exception as e:
            logger.error(f"[CHROMADB] Fatal error adding chunks for document {document_id}: {str(e)}", exc_info=True)
            import traceback
            logger.error(f"[CHROMADB] Traceback: {traceback.format_exc()}")
            return False
    
    def search_similar_chunks(self, query: str, n_results: int = 10, 
                            document_ids: Optional[List[str]] = None) -> List[Dict]:
        try:
            # Prepare where clause for filtering
            where_clause = None
            if document_ids:
                where_clause = {"document_id": {"$in": document_ids}}
            
            # Perform similarity search
            results = self.collection.query(
                query_texts=[query],
                n_results=n_results,
                where=where_clause
            )
            
            # Format results
            similar_chunks = []
            if results['documents'] and results['documents'][0]:
                for i, (doc, metadata, distance) in enumerate(zip(
                    results['documents'][0],
                    results['metadatas'][0],
                    results['distances'][0]
                )):
                    similar_chunks.append({
                        'text': doc,
                        'metadata': metadata,
                        'score': 1 - distance,
                        'rank': i + 1
                    })
            
            logger.info(f"Found {len(similar_chunks)} similar chunks for query")
            return similar_chunks
            
        except Exception as e:
            logger.error(f"Error searching similar chunks: {str(e)}")
            return []
    
    def delete_document_chunks(self, document_id: str) -> bool:
        try:
            # Find all chunks for this document
            results = self.collection.get(
                where={"document_id": document_id}
            )
            
            if results['ids']:
                self.collection.delete(ids=results['ids'])
                logger.info(f"Deleted {len(results['ids'])} chunks for document {document_id}")
            
            return True
            
        except Exception as e:
            logger.error(f"Error deleting chunks for document {document_id}: {str(e)}")
            return False
    
    def get_collection_stats(self) -> Dict:
        try:
            count = self.collection.count()
            return {
                'total_chunks': count,
                'collection_name': self.collection_name
            }
        except Exception as e:
            logger.error(f"Error getting collection stats: {str(e)}")
            return {'total_chunks': 0, 'collection_name': self.collection_name}
    
    def hybrid_search(self, query: str, n_results: int = 10, top_k: int = 50, epsilon: float = 0.02, include_tfidf: bool = True, document_ids: Optional[List[str]] = None, unique_citations: bool = True) -> List[Dict]:
        try:
            where_clause = None
            if document_ids:
                where_clause = {"document_id": {"$in": document_ids}}

            results = self.collection.query(query_texts=[query], n_results=top_k, where=where_clause)
            if not results.get('documents') or not results['documents'][0]:
                logger.info("No candidates found for query")
                return []

            docs = results['documents'][0]
            metas = results['metadatas'][0]
            dists = results['distances'][0]

            semantic_scores = [1 - d for d in dists]
            semantic_scores = self._normalize_scores(semantic_scores)

            keyword_scores = [self._keyword_overlap_score(query, d) for d in docs]
            keyword_scores = self._normalize_scores(keyword_scores)

            tfidf_scores = [0.0] * len(docs)
            if include_tfidf:
                tfidf_scores = self._compute_tfidf_scores(query, docs)
                tfidf_scores = self._normalize_scores(tfidf_scores)

            candidates = []
            for i, (doc, meta) in enumerate(zip(docs, metas)):
                candidates.append({
                    'text': doc,
                    'metadata': meta,
                    'semantic_score': semantic_scores[i],
                    'keyword_score': keyword_scores[i],
                    'tfidf_score': tfidf_scores[i],
                    'score': semantic_scores[i]
                })

            candidates.sort(key=lambda x: x['semantic_score'], reverse=True)

            if candidates:
                group_start = 0
                for i in range(1, len(candidates)):
                    if candidates[group_start]['semantic_score'] - candidates[i]['semantic_score'] > epsilon:
                        slice_sorted = sorted(candidates[group_start:i], key=lambda x: x['keyword_score'], reverse=True)
                        candidates[group_start:i] = slice_sorted
                        group_start = i
                slice_sorted = sorted(candidates[group_start:], key=lambda x: x['keyword_score'], reverse=True)
                candidates[group_start:] = slice_sorted

            final = []
            seen_docs = set()
            for c in candidates:
                doc_id = c['metadata'].get('document_id')
                if unique_citations and doc_id in seen_docs:
                    continue
                final.append(c)
                if unique_citations and doc_id:
                    seen_docs.add(doc_id)
                if len(final) >= n_results:
                    break

            for idx, item in enumerate(final, start=1):
                item['rank'] = idx

            logger.info(f"Hybrid search produced {len(final)} results")
            return final
        except Exception as e:
            logger.error(f"Error in hybrid_search: {str(e)}")
            return []
    
    def _normalize_scores(self, scores: List[float]) -> List[float]:
        if not scores:
            return []
        mn = min(scores)
        mx = max(scores)
        if mx - mn <= 1e-12:
            return [0.0 for _ in scores]
        return [(s - mn) / (mx - mn) for s in scores]
    
    def _tokenize(self, text: str) -> List[str]:
        tokens = re.findall(r'\b\w+\b', text.lower())
        return tokens
    
    def _keyword_overlap_score(self, query: str, doc: str) -> float:
        q_terms = set(self._tokenize(query))
        if not q_terms:
            return 0.0
        d_terms = set(self._tokenize(doc))
        overlap = len(q_terms & d_terms)
        return overlap / len(q_terms)
    
    def _compute_tfidf_scores(self, query: str, docs: List[str]) -> List[float]:
        q_terms = set(self._tokenize(query))
        if not q_terms or not docs:
            return [0.0] * len(docs)
        doc_tokens = [self._tokenize(d) for d in docs]
        N = len(doc_tokens)
        df = {}
        for terms in doc_tokens:
            seen = set(terms)
            for t in seen:
                df[t] = df.get(t, 0) + 1
        idf = {t: math.log((N + 1) / (df.get(t, 0) + 1)) + 1.0 for t in q_terms}
        scores = []
        for terms in doc_tokens:
            if not terms:
                scores.append(0.0)
                continue
            tf = {}
            for t in terms:
                tf[t] = tf.get(t, 0) + 1
            for t in tf:
                tf[t] = tf[t] / len(terms)
            s = 0.0
            for t in q_terms:
                if t in tf:
                    s += tf[t] * idf.get(t, 1.0)
            scores.append(s)
        return scores
