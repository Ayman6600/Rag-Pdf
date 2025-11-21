# Setup and Run Instructions

## Prerequisites

Before running the project, ensure you have the following installed:

1. **Python 3.10+** - Check with `python --version`
2. **Node.js 18+** - Check with `node --version`
3. **Google Gemini API Key** - Get one at [https://ai.google.dev](https://ai.google.dev)
4. **Clerk Account** - Sign up at [https://clerk.com](https://clerk.com) and get:
   - Publishable Key
   - Secret Key

## Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create/Activate virtual environment:**
   
   **Windows:**
   ```bash
   python -m venv venv
   venv\Scripts\activate
   ```
   
   **macOS/Linux:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Create `.env` file in the `backend/` directory:**
   ```env
   SECRET_KEY=your-django-secret-key-here
   DEBUG=True
   ALLOWED_HOSTS=localhost,127.0.0.1
   
   # API Keys
   GEMINI_API_KEY=your-google-gemini-api-key-here
   CLERK_SECRET_KEY=your-clerk-secret-key-here
   
   # Optional: Custom paths (defaults shown)
   CHROMADB_PATH=chroma_db
   PDFS_PATH=pdfs
   ```

5. **Run database migrations:**
   ```bash
   python manage.py migrate
   ```

6. **Create PDFs directory (if it doesn't exist):**
   ```bash
   mkdir pdfs
   ```
   
   Add your PDF files to the `pdfs/` folder if you want to ingest existing documents.

7. **Ingest PDFs (optional - only if you have PDFs in the pdfs folder):**
   ```bash
   python manage.py ingest_pdfs
   ```

8. **Start the backend server:**
   ```bash
   python run.py
   ```
   
   The backend will run on `http://localhost:8000`

## Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file in the `frontend/` directory:**
   ```env
   VITE_CLERK_PUBLISHABLE_KEY=your-clerk-publishable-key-here
   VITE_API_BASE_URL=http://localhost:8000/api
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   
   The frontend will run on `http://localhost:5173`

## Running the Application

1. Start the backend server (from `backend/` directory):
   ```bash
   python run.py
   ```

2. Start the frontend server (from `frontend/` directory):
   ```bash
   npm run dev
   ```

3. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

4. Sign in with Clerk authentication

5. Upload PDFs using the Upload page or place them in the `backend/pdfs/` folder and run `python manage.py ingest_pdfs`

## Management Commands

Run these from the `backend/` directory:

```bash
# Ingest all PDFs from pdfs/ folder
python manage.py ingest_pdfs

# Clean all data and re-ingest PDFs
python manage.py clean_and_reingest --confirm

# Clear only embeddings (keeps documents)
python manage.py clear_embeddings --confirm

# Generate summaries for all documents
python manage.py generate_summaries
```

## Troubleshooting

### Backend Issues

- **PDFs not ingesting**: Check that `GEMINI_API_KEY` is valid and ChromaDB path is writable
- **API 401 errors**: Verify `CLERK_SECRET_KEY` is correct and JWT tokens are being sent
- **CORS errors**: Verify `CORS_ALLOWED_ORIGINS` in `backend/rag_backend/settings.py` includes your frontend URL
- **Database errors**: Run `python manage.py migrate` to ensure all migrations are applied

### Frontend Issues

- **Authentication not working**: Verify `VITE_CLERK_PUBLISHABLE_KEY` is set correctly
- **API calls failing**: Check that `VITE_API_BASE_URL` matches your backend URL and the backend is running
- **PDF viewer blank**: Check browser console for errors, ensure PDF is accessible

### Common Solutions

1. **Port already in use**: Change the port in `run.py` (backend) or `vite.config.ts` (frontend)
2. **Module not found**: Reinstall dependencies with `pip install -r requirements.txt` or `npm install`
3. **Environment variables not loading**: Ensure `.env` files are in the correct directories and restart the servers

## Production Deployment

For production deployment:

1. Set `DEBUG=False` in backend `.env`
2. Set a strong `SECRET_KEY`
3. Configure proper `ALLOWED_HOSTS`
4. Use PostgreSQL instead of SQLite
5. Set up proper CORS origins
6. Configure SSL/HTTPS
7. Set up proper logging
8. Use environment variables for all sensitive data

## File Structure

```
pdf-rag-retrieval-main/
├── backend/
│   ├── .env                    # Backend environment variables
│   ├── manage.py
│   ├── requirements.txt
│   ├── run.py                  # Backend startup script
│   ├── documents/              # Main app
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── services/           # PDF, embedding, ChromaDB, Gemini services
│   │   └── urls.py
│   ├── favorites/              # Favorites app
│   └── rag_backend/            # Django settings
├── frontend/
│   ├── .env                    # Frontend environment variables
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── pages/              # React pages
│       ├── components/         # React components
│       └── lib/
│           └── api.ts          # API client
├── chroma_db/                  # ChromaDB data directory
└── pdfs/                       # PDF storage directory
```

