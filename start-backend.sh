#!/bin/bash

# Start Backend Server
cd "$(dirname "$0")/backend"

echo "=========================================="
echo "Starting Backend Server"
echo "=========================================="
echo "URL: http://localhost:8000"
echo "API: http://localhost:8000/api"
echo ""
echo "Press Ctrl+C to stop"
echo "=========================================="
echo ""

python run.py

