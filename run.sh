#!/bin/bash

# PDF RAG Retrieval System - Run Script
# This script helps you run both backend and frontend servers

echo "=========================================="
echo "PDF RAG Retrieval System - Run Script"
echo "=========================================="
echo ""
echo "Choose an option:"
echo "1) Start Backend Server (Django)"
echo "2) Start Frontend Server (Vite)"
echo "3) Check if servers are running"
echo "4) Stop all servers"
echo "5) Start both servers (in background)"
echo ""
read -p "Enter your choice (1-5): " choice

case $choice in
  1)
    echo ""
    echo "Starting Backend Server on http://localhost:8000"
    echo "Press Ctrl+C to stop"
    echo ""
    cd backend
    python run.py
    ;;
  2)
    echo ""
    echo "Starting Frontend Server on http://localhost:5173"
    echo "Press Ctrl+C to stop"
    echo ""
    cd frontend
    npm run dev
    ;;
  3)
    echo ""
    echo "Checking running servers..."
    echo ""
    if pgrep -f "python.*run.py" > /dev/null; then
      echo "✓ Backend server is running (port 8000)"
    else
      echo "✗ Backend server is not running"
    fi
    if pgrep -f "vite" > /dev/null; then
      echo "✓ Frontend server is running (port 8080)"
    else
      echo "✗ Frontend server is not running"
    fi
    echo ""
    ;;
  4)
    echo ""
    echo "Stopping all servers..."
    pkill -f "python.*run.py"
    pkill -f "vite"
    pkill -f "npm.*dev"
    echo "✓ All servers stopped"
    echo ""
    ;;
  5)
    echo ""
    echo "Starting both servers in background..."
    cd backend
    nohup python run.py > /tmp/backend.log 2>&1 &
    BACKEND_PID=$!
    echo "✓ Backend started (PID: $BACKEND_PID)"
    
    cd ../frontend
    nohup npm run dev > /tmp/frontend.log 2>&1 &
    FRONTEND_PID=$!
    echo "✓ Frontend started (PID: $FRONTEND_PID)"
    echo ""
    echo "Backend: http://localhost:8000"
    echo "Frontend: http://localhost:8080"
    echo ""
    echo "Logs:"
    echo "  Backend: tail -f /tmp/backend.log"
    echo "  Frontend: tail -f /tmp/frontend.log"
    echo ""
    echo "To stop: ./stop.sh or pkill -f 'python.*run.py|vite'"
    echo ""
    ;;
  *)
    echo "Invalid choice"
    exit 1
    ;;
esac

