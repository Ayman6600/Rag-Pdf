#!/bin/bash

# Stop all servers
echo "Stopping all servers..."

pkill -f "python.*run.py" && echo "✓ Backend server stopped" || echo "✗ Backend server was not running"
pkill -f "vite" && echo "✓ Frontend server stopped" || echo "✗ Frontend server was not running"
pkill -f "npm.*dev" && echo "✓ npm dev processes stopped" || echo ""

echo ""
echo "All servers stopped."

