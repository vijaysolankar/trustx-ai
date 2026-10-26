#!/usr/bin/env bash
# Start TrustX AI development environment (Backend FastAPI + Frontend Vite)
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "=== Starting TrustX AI Development Stack ==="
echo "Project Root: $PROJECT_ROOT"

cd "$PROJECT_ROOT"

# Ensure venv exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
    venv/bin/pip install -r requirements.txt
fi

# Run backend
echo "Starting FastAPI backend on http://localhost:8000..."
venv/bin/python main.py &
BACKEND_PID=$!

# Trap cleanup on exit
cleanup() {
    echo "Stopping servers..."
    kill $BACKEND_PID 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# Run frontend dev server
echo "Starting Vite frontend..."
cd "$PROJECT_ROOT/frontend"
npm run dev

wait $BACKEND_PID
