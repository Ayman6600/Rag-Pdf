# Complete Setup Guide - Production Ready

## Prerequisites

- Python 3.10+ (or use Django 4.2.26 for Python 3.9)
- Node.js 18+
- PostgreSQL (for production) or SQLite (for development)
- Clerk account (for authentication)
- Google Gemini API key

---

## Step 1: Backend Setup

### 1.1 Create Virtual Environment

```bash
cd backend

# For Python 3.10+
python3.10 -m venv venv

# OR for Python 3.9 (use Django 4.2.26)
python3.9 -m venv venv
```

### 1.2 Activate Virtual Environment

```bash
# macOS/Linux
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### 1.3 Install Dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

**Note:** If you have Python 3.9, update `requirements.txt`:
```bash
# Change Django==5.0.3 to Django==4.2.26
sed -i '' 's/Django==5.0.3/Django==4.2.26/' requirements.txt
pip install -r requirements.txt
```

### 1.4 Configure Environment Variables

```bash
cp .env.example .env
# Edit .env and add your keys:
# - SECRET_KEY (generate with: python -c "import secrets; print(secrets.token_urlsafe(50))")
# - CLERK_SECRET_KEY (from Clerk dashboard)
# - GEMINI_API_KEY (from Google AI Studio)
# - DATABASE_URL (for PostgreSQL, or leave empty for SQLite)
```

### 1.5 Run Database Migrations

```bash
python manage.py migrate
```

### 1.6 Create Superuser (Optional)

```bash
python manage.py createsuperuser
```

### 1.7 Start Backend Server

```bash
python manage.py runserver 0.0.0.0:8000
```

**Verify:** Open http://localhost:8000/api/health/ - should return `{"status": "healthy"}`

---

## Step 2: Frontend Setup

### 2.1 Install Dependencies

```bash
cd frontend
npm install
```

### 2.2 Configure Environment Variables

```bash
cp .env.example .env
# Edit .env and add:
# - VITE_API_BASE_URL=http://localhost:8000/api
# - VITE_CLERK_PUBLISHABLE_KEY (from Clerk dashboard)
```

### 2.3 Start Frontend Server

```bash
npm run dev
```

**Verify:** Open http://localhost:5173 - should see landing page

---

## Step 3: Database Setup (Production)

### PostgreSQL Setup

```bash
# Create database
createdb pdf_rag_db

# Or using psql
psql -U postgres
CREATE DATABASE pdf_rag_db;
\q

# Update .env
DATABASE_URL=postgresql://user:password@localhost:5432/pdf_rag_db
```

### Run Migrations

```bash
cd backend
source venv/bin/activate
python manage.py migrate
```

---

## Step 4: Testing the Application

### 4.1 Test Backend Health

```bash
curl http://localhost:8000/api/health/
```

Expected response:
```json
{
  "status": "healthy",
  "database": "connected",
  "chromadb": "connected",
  "chromadb_chunks": 0,
  "gemini_configured": true
}
```

### 4.2 Test Frontend

1. Open http://localhost:5173
2. Sign up/Sign in with Clerk
3. Upload a PDF document
4. Search for content
5. Ask questions in chat

---

## Step 5: Production Deployment

### Railway Deployment

**Backend:**
1. Connect GitHub repo to Railway
2. Set environment variables in Railway dashboard
3. Deploy

**Frontend:**
1. Connect to Vercel/Netlify
2. Set environment variables
3. Deploy

### Environment Variables for Production

**Backend:**
```bash
SECRET_KEY=<generate-secure-key>
DEBUG=False
ALLOWED_HOSTS=your-domain.com
DATABASE_URL=<railway-postgres-url>
CLERK_SECRET_KEY=<production-key>
GEMINI_API_KEY=<your-key>
CHROMADB_PATH=./chroma_db
PDFS_PATH=./pdfs
```

**Frontend:**
```bash
VITE_API_BASE_URL=https://your-backend.railway.app/api
VITE_CLERK_PUBLISHABLE_KEY=<production-key>
```

---

## Troubleshooting

### Issue: SQLite version too old for ChromaDB

**Solution 1:** Use PostgreSQL (recommended)
```bash
# Install PostgreSQL
brew install postgresql  # macOS
# OR
sudo apt-get install postgresql  # Linux

# Create database and update DATABASE_URL
```

**Solution 2:** Upgrade SQLite
```bash
brew install sqlite  # macOS
# Then rebuild Python or use pysqlite3
pip install pysqlite3-binary
```

### Issue: Django 5.0.3 requires Python 3.10+

**Solution:** Use Django 4.2.26 (compatible with Python 3.9)
```bash
# Update requirements.txt
Django==4.2.26
pip install -r requirements.txt
```

### Issue: CORS errors

**Solution:** Check `CORS_ALLOWED_ORIGINS` in `settings.py` includes your frontend URL

### Issue: Authentication not working

**Solution:** 
1. Verify `CLERK_SECRET_KEY` is set correctly
2. Check Clerk dashboard for correct key
3. Ensure middleware is in `MIDDLEWARE` list

---

## Quick Start Script

```bash
#!/bin/bash
# setup.sh

echo "Setting up RAG Document Retrieval System..."

# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
echo "⚠️  Please edit backend/.env with your API keys"
python manage.py migrate

# Frontend
cd ../frontend
npm install
cp .env.example .env
echo "⚠️  Please edit frontend/.env with your Clerk key"

echo "✅ Setup complete! Start servers:"
echo "   Backend:  cd backend && source venv/bin/activate && python manage.py runserver"
echo "   Frontend: cd frontend && npm run dev"
```

---

## Verification Checklist

- [ ] Backend health check returns `{"status": "healthy"}`
- [ ] Frontend loads at http://localhost:5173
- [ ] Can sign in with Clerk
- [ ] Can upload PDF
- [ ] Can search documents
- [ ] Can ask questions in chat
- [ ] Documents appear in list
- [ ] Favorites work
- [ ] History is saved

---

## Support

For issues, check:
1. Backend logs: `backend/logs/django.log`
2. Browser console for frontend errors
3. Network tab for API errors

