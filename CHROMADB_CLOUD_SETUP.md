# ChromaDB Cloud Integration Guide

## Overview

The application now supports both **local ChromaDB** (persistent storage) and **ChromaDB Cloud** (API-based). When ChromaDB Cloud credentials are provided, the system automatically uses the cloud service instead of local storage.

## Configuration

### Option 1: ChromaDB Cloud (Recommended for Production)

Add these environment variables to your `.env` file:

```bash
# ChromaDB Cloud API credentials
CHROMA_API_KEY=ck-C7FfqG6ZFy2BaHNcKnVKvuBiC1EaJJwY82GJvmfbSsUF
CHROMA_TENANT=553fa8ee-cf19-485f-ad79-265bb471d09d
CHROMA_DATABASE=Rag-pdf
```

**Note:** Leave `CHROMADB_PATH` empty or it will be ignored when cloud credentials are provided.

### Option 2: Local ChromaDB (Development)

For local development, leave the ChromaDB Cloud variables empty:

```bash
# Local ChromaDB (leave cloud variables empty)
CHROMADB_PATH=./chroma_db
# CHROMA_API_KEY=
# CHROMA_TENANT=
# CHROMA_DATABASE=
```

## How It Works

The system automatically detects which mode to use:

1. **If `CHROMA_API_KEY`, `CHROMA_TENANT`, and `CHROMA_DATABASE` are all set:**
   - Uses ChromaDB Cloud (API mode)
   - Connects to `api.trychroma.com`
   - Uses HTTPS (port 443)

2. **If any of the cloud credentials are missing:**
   - Falls back to local persistent ChromaDB
   - Uses the path specified in `CHROMADB_PATH`

## Setup Steps

### 1. Update Backend `.env` File

```bash
cd backend
cp .env.example .env
```

Edit `.env` and add your ChromaDB Cloud credentials:

```bash
CHROMA_API_KEY=ck-C7FfqG6ZFy2BaHNcKnVKvuBiC1EaJJwY82GJvmfbSsUF
CHROMA_TENANT=553fa8ee-cf19-485f-ad79-265bb471d09d
CHROMA_DATABASE=Rag-pdf
```

### 2. Restart Backend Server

```bash
# Stop the current server (Ctrl+C)
# Then restart
python manage.py runserver
```

### 3. Verify Connection

Check the backend logs. You should see:

```
INFO: Using ChromaDB Cloud (API mode)
INFO: Connected to ChromaDB Cloud: tenant=553fa8ee-cf19-485f-ad79-265bb471d09d, database=Rag-pdf
```

Or test the health endpoint:

```bash
curl http://localhost:8000/api/health/
```

The response should show `"chromadb": "connected"`.

## Migration from Local to Cloud

If you have existing data in local ChromaDB and want to migrate to cloud:

1. **Export data from local ChromaDB** (if needed)
2. **Set up ChromaDB Cloud credentials** in `.env`
3. **Re-upload documents** - The system will automatically use ChromaDB Cloud
4. **Old local data** remains in `./chroma_db` but won't be used

## Troubleshooting

### Issue: "Error initializing ChromaDB"

**Possible causes:**
- Invalid API key
- Wrong tenant ID
- Database name doesn't exist
- Network connectivity issues

**Solutions:**
1. Verify credentials in ChromaDB dashboard
2. Check network connection
3. Verify database name matches exactly (case-sensitive)
4. Check backend logs for detailed error messages

### Issue: Still using local ChromaDB

**Check:**
1. Environment variables are set correctly in `.env`
2. Backend server was restarted after changing `.env`
3. No typos in variable names (case-sensitive)

### Issue: Connection timeout

**Solutions:**
1. Check firewall settings
2. Verify `api.trychroma.com` is accessible
3. Check if using proxy/VPN

## Benefits of ChromaDB Cloud

✅ **Scalability:** No local storage limits  
✅ **Reliability:** Managed service with backups  
✅ **Performance:** Optimized cloud infrastructure  
✅ **Multi-instance:** Share data across multiple app instances  
✅ **No SQLite issues:** Avoids SQLite version compatibility problems  

## Code Changes Made

1. **Updated `ChromaDBService`** to support both local and cloud modes
2. **Added utility function** `get_chromadb_service()` for consistent initialization
3. **Updated all service initializations** to use the utility function
4. **Updated management commands** to support cloud mode

## Files Modified

- `backend/documents/services/chromadb_service.py` - Added cloud support
- `backend/documents/utils.py` - New utility function
- `backend/documents/views.py` - Updated to use utility function
- `backend/documents/management/commands/ingest_pdfs.py` - Updated for cloud
- `backend/rag_backend/settings.py` - Added environment variables
- `backend/.env.example` - Added cloud credentials template

## Testing

After setup, test the integration:

1. **Upload a PDF** via the frontend
2. **Search for content** - Should work with cloud ChromaDB
3. **Check health endpoint** - Should show cloud connection
4. **View backend logs** - Should show "Using ChromaDB Cloud (API mode)"

---

**Status:** ✅ ChromaDB Cloud integration complete and ready to use!

