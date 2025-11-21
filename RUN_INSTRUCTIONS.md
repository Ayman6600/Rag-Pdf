# Running the Project

## Quick Start

### Option 1: Run Both Servers in Separate Terminals (Recommended)

**Terminal 1 - Backend:**
```bash
cd /Users/aymanshilledar/Downloads/pdf-rag-retrieval-main
./start-backend.sh
```

**Terminal 2 - Frontend:**
```bash
cd /Users/aymanshilledar/Downloads/pdf-rag-retrieval-main
./start-frontend.sh
```

### Option 2: Run with Helper Script

```bash
cd /Users/aymanshilledar/Downloads/pdf-rag-retrieval-main
./run.sh
```

Then choose:
- Option 1: Start Backend Server
- Option 2: Start Frontend Server
- Option 3: Check if servers are running
- Option 4: Stop all servers
- Option 5: Start both in background

### Option 3: Manual Start

**Backend (Terminal 1):**
```bash
cd backend
python run.py
```

**Frontend (Terminal 2):**
```bash
cd frontend
npm run dev
```

## Stop Servers

### Stop All Servers:
```bash
./stop.sh
```

### Or manually:
- Press `Ctrl+C` in each terminal window
- Or run: `pkill -f "python.*run.py|vite"`

## Access the Application

- **Frontend:** http://localhost:8080
- **Backend API:** http://localhost:8000/api
- **Backend Admin:** http://localhost:8000/admin

## Environment Setup

### Backend (`backend/.env` or `backend/.env.local`)
```env
SECRET_KEY=your-django-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
GEMINI_API_KEY=your-google-gemini-api-key
CLERK_SECRET_KEY=your-clerk-secret-key
CHROMADB_PATH=chroma_db
PDFS_PATH=pdfs
```

### Frontend (`frontend/.env.local`)
```env
VITE_CLERK_PUBLISHABLE_KEY=your-clerk-publishable-key
VITE_API_BASE_URL=http://localhost:8000/api
```

## Troubleshooting

### Port Already in Use

If port 8000 or 5173 is already in use:

**Backend:**
```bash
# Check what's using port 8000
lsof -i :8000

# Kill the process (replace PID with actual process ID)
kill -9 <PID>
```

**Frontend:**
```bash
# Check what's using port 8080
lsof -i :8080

# Kill the process
kill -9 <PID>
```

### Backend Won't Start

1. Check if migrations are up to date:
   ```bash
   cd backend
   python manage.py migrate
   ```

2. Check if `.env` file exists with required variables

3. Verify Python version (needs Python 3.10+):
   ```bash
   python --version
   ```

### Frontend Won't Start

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. Check if `.env.local` exists with `VITE_CLERK_PUBLISHABLE_KEY`

3. Verify Node.js version (needs Node.js 18+):
   ```bash
   node --version
   ```

### Check Server Status

```bash
# Check if backend is running
curl http://localhost:8000/api/docs/

# Check if frontend is running
curl http://localhost:8080
```

## Development Workflow

1. **Start Backend** (Terminal 1):
   ```bash
   ./start-backend.sh
   ```

2. **Start Frontend** (Terminal 2):
   ```bash
   ./start-frontend.sh
   ```

3. **Open Browser:**
   - Navigate to http://localhost:5173
   - Sign in with Clerk
   - Start using the application

4. **Stop Servers:**
   - Press `Ctrl+C` in each terminal
   - Or run: `./stop.sh`

## Background Process Logs

If you started servers in background (option 5 in run.sh):

```bash
# View backend logs
tail -f /tmp/backend.log

# View frontend logs
tail -f /tmp/frontend.log
```

