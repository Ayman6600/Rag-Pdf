# Document Ingestion Pipeline Workflow

## Complete Workflow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    DOCUMENT INGESTION PIPELINE                   │
└─────────────────────────────────────────────────────────────────┘

ENTRY POINTS:
├─ Web Upload: POST /api/docs/upload/ → upload_pdf()
└─ CLI Command: python manage.py ingest_pdfs → ingest_pdfs.py

┌─────────────────────────────────────────────────────────────────┐
│ STAGE 1: FILE VALIDATION & STORAGE                              │
├─────────────────────────────────────────────────────────────────┤
│ • Validate file type (PDF only)                                 │
│ • Check file size (100KB - 10MB)                               │
│ • Save to disk (user-specific directory for uploads)            │
│ • Generate document ID (MD5 hash of file content)              │
│ • Check for duplicates                                          │
│ [LOG: [INGESTION] Starting document processing]                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 2: SERVICE INITIALIZATION                                 │
├─────────────────────────────────────────────────────────────────┤
│ • Initialize PDFService                                         │
│ • Initialize EmbeddingService                                    │
│ • Initialize ChromaDBService (lazy)                             │
│ • Initialize GeminiService (optional, lazy)                     │
│ [LOG: [INGESTION] Services initialized | ChromaDB: ✓ | Gemini: ✓]│
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 3: DUPLICATE DETECTION                                    │
├─────────────────────────────────────────────────────────────────┤
│ • Check if document exists in database                          │
│ • If exists and force=False → Skip                              │
│ • If exists and force=True → Re-process                         │
│ [LOG: [INGESTION] Document already exists / will re-process]    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 4: TEXT EXTRACTION                                        │
├─────────────────────────────────────────────────────────────────┤
│ • Use PyMuPDF (fitz) to extract text from PDF                    │
│ • Extract metadata (title, filename, file_size)                 │
│ • Validate text is not empty                                    │
│ [LOG: [INGESTION] Text extraction complete | Length: X chars]  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 5: DOCUMENT RECORD CREATION                               │
├─────────────────────────────────────────────────────────────────┤
│ • Create/update Document record in Django DB                   │
│ • Set clerk_user_id (None for ingested, user_id for uploads)   │
│ • If force=True: Delete existing chunks first                   │
│ [LOG: [INGESTION] Created/updated document record]              │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 6: TEXT CHUNKING                                          │
├─────────────────────────────────────────────────────────────────┤
│ • Split text into chunks (default: 1000 chars, 200 overlap)    │
│ • Clean and normalize text                                      │
│ • Create chunk dictionaries with metadata                       │
│ [LOG: [INGESTION] Text chunking complete | Created X chunks]    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 7: DATABASE CHUNK STORAGE                                 │
├─────────────────────────────────────────────────────────────────┤
│ • Create DocumentChunk records in Django DB                     │
│ • Generate embedding_id for each chunk                          │
│ • Store chunk text and metadata                                 │
│ [LOG: [INGESTION] Saved X chunks to database]                   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 8: CHROMADB INTEGRATION (with retry logic)                │
├─────────────────────────────────────────────────────────────────┤
│ • Batch chunks (200 per batch for quota limits)                 │
│ • Truncate chunks >15KB (ChromaDB Cloud limit)                  │
│ • Add batches to ChromaDB collection                            │
│ • RETRY LOGIC:                                                   │
│   - Exponential backoff on network errors                       │
│   - Individual chunk fallback for failed batches                 │
│   - Quota limit handling with smaller batches                   │
│ [LOG: [CHROMADB] Added batch X (Y chunks) successfully]         │
│ [LOG: [CHROMADB] Completed: Added X/Y chunks (Z%)]               │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 9: CHROMADB VALIDATION                                    │
├─────────────────────────────────────────────────────────────────┤
│ • Query ChromaDB for chunks belonging to document               │
│ • Compare found chunks vs expected chunks                       │
│ • Validate at least 90% of chunks are present                    │
│ [LOG: [INGESTION] ChromaDB validation passed/failed]           │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 10: SUMMARY GENERATION (optional)                         │
├─────────────────────────────────────────────────────────────────┤
│ • If generate_summary=True and Gemini available:                │
│   - Combine all chunk text                                      │
│   - Generate AI summary using Gemini                            │
│   - Save to Document.summary field                              │
│ [LOG: [INGESTION] Summary generated successfully]                │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ COMPLETION                                                       │
├─────────────────────────────────────────────────────────────────┤
│ • Return result dictionary with:                                │
│   - success: bool                                               │
│   - chunks_count: int                                           │
│   - chromadb_success: bool                                      │
│   - chromadb_validated: bool                                    │
│   - summary_generated: bool                                     │
│   - errors: List[str]                                           │
│   - warnings: List[str]                                         │
│ [LOG: [INGESTION] Document processing complete]                  │
└─────────────────────────────────────────────────────────────────┘
```

## Key Files

- **`backend/documents/utils.py`** - `process_document()` unified function
- **`backend/documents/views.py`** - `upload_pdf()` endpoint
- **`backend/documents/management/commands/ingest_pdfs.py`** - CLI command
- **`backend/documents/services/pdf_service.py`** - PDF text extraction
- **`backend/documents/services/embedding_service.py`** - Text chunking
- **`backend/documents/services/chromadb_service.py`** - Vector storage with retry logic

## Improvements Implemented

### 1. Comprehensive Logging
- Stage-by-stage logging with `[INGESTION]` and `[CHROMADB]` prefixes
- Detailed progress tracking at each pipeline step
- Error and warning logging with full context
- Success/failure metrics

### 2. Post-Ingestion Validation
- Automatic ChromaDB validation after chunk addition
- Verifies chunks are actually present in ChromaDB
- Reports validation status in results
- Allows 10% tolerance for truncation

### 3. Enhanced Error Handling
- **Retry Logic**: Exponential backoff (2s, 4s, 8s) for network errors
- **Individual Chunk Fallback**: If batch fails, try adding chunks one-by-one
- **Quota Limit Handling**: Automatically reduces batch size when quota exceeded
- **Success Rate Tracking**: Returns success if ≥90% of chunks added
- **Error Recovery**: Continues processing even if some chunks fail

### 4. Progress Tracking
- Real-time progress percentage during batch processing
- ETA calculation based on average processing time
- Detailed statistics in final summary:
  - Processed/Skipped/Error counts
  - Total chunks created
  - Average chunks per document
  - ChromaDB success rate
  - Validation rate
  - Summary generation rate
  - Total and average processing time

## Error Handling Flow

```
ChromaDB Add Batch
    ↓
[Success] → Continue
    ↓
[Quota Error] → Retry with smaller batches → Individual chunks
    ↓
[Network Error] → Retry with backoff (2s, 4s, 8s) → Individual chunks
    ↓
[Other Error] → Log error → Try individual chunks
    ↓
[Final Result] → Return success if ≥90% chunks added
```

## Common Issues & Solutions

### Issue 1: ChromaDB Quota Limits
- **Solution**: Automatic batching (200 chunks) and truncation (15KB max)
- **Fallback**: Individual chunk addition if batch fails

### Issue 2: Network Errors
- **Solution**: Exponential backoff retry (3 attempts)
- **Fallback**: Individual chunk addition

### Issue 3: Partial Ingestion
- **Solution**: Validation step verifies chunks in ChromaDB
- **Detection**: Reports found vs expected chunk count

### Issue 4: Large Files
- **Solution**: Chunking with overlap preserves context
- **Optimization**: Truncation prevents quota issues

## Usage Examples

### Web Upload
```python
POST /api/docs/upload/
Body: multipart/form-data with PDF file(s)
Response: {
    "message": "Processed X file(s)",
    "documents": [...],
    "errors": [],
    "success_count": X,
    "error_count": 0
}
```

### CLI Command
```bash
# Basic ingestion
python manage.py ingest_pdfs

# Force re-ingestion
python manage.py ingest_pdfs --force

# With summaries
python manage.py ingest_pdfs --generate-summaries

# Limit files (testing)
python manage.py ingest_pdfs --max-files 5

# Skip ChromaDB (testing)
python manage.py ingest_pdfs --skip-chromadb
```

## Monitoring & Debugging

All stages log with prefixes:
- `[INGESTION]` - Main pipeline stages
- `[CHROMADB]` - ChromaDB operations
- `[INGESTION] Stage X:` - Specific stage details

Check logs for:
- Processing progress
- Error details with full tracebacks
- Validation results
- Success rates

## Performance Metrics

The ingestion command now reports:
- Processing time per file
- Total processing time
- Average chunks per document
- ChromaDB success rate
- Validation rate
- Summary generation rate

