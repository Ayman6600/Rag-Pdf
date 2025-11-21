#!/bin/bash

# Start Frontend Server
cd "$(dirname "$0")/frontend"

echo "=========================================="
echo "Starting Frontend Server"
echo "=========================================="
echo "URL: http://localhost:8080"
echo ""
echo "Press Ctrl+C to stop"
echo "=========================================="
echo ""

npm run dev

