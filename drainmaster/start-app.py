#!/usr/bin/env python3
"""
DrainMaster App Startup Script
Starts both backend and frontend servers
"""

import subprocess
import sys
import os
import time
import threading
from pathlib import Path

def run_command(command, cwd=None, name="Process"):
    """Run a command and handle output"""
    try:
        print(f"🚀 Starting {name}...")
        process = subprocess.Popen(
            command,
            shell=True,
            cwd=cwd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            universal_newlines=True,
            bufsize=1
        )
        
        # Print output in real-time
        if process.stdout:
            for line in process.stdout:
                print(f"[{name}] {line.rstrip()}")
            
        process.wait()
        return process.returncode
    except Exception as e:
        print(f"❌ Error starting {name}: {e}")
        return 1

def main():
    print("🌊 DrainMaster App Startup")
    print("=" * 40)
    
    # Get the project root directory
    project_root = Path(__file__).parent
    backend_dir = project_root / "backend"
    frontend_dir = project_root / "frontend"
    
    # Check if directories exist
    if not backend_dir.exists():
        print("❌ Backend directory not found!")
        return 1
    
    if not frontend_dir.exists():
        print("❌ Frontend directory not found!")
        return 1
    
    print("📁 Project structure found:")
    print(f"   Backend: {backend_dir}")
    print(f"   Frontend: {frontend_dir}")
    print()
    
    # Start backend server
    backend_cmd = "python app.py"
    backend_thread = threading.Thread(
        target=run_command,
        args=(backend_cmd, backend_dir, "Backend"),
        daemon=True
    )
    backend_thread.start()
    
    # Wait a moment for backend to start
    time.sleep(3)
    
    # Start frontend server
    frontend_cmd = "python -m http.server 8000"
    frontend_thread = threading.Thread(
        target=run_command,
        args=(frontend_cmd, frontend_dir, "Frontend"),
        daemon=True
    )
    frontend_thread.start()
    
    print()
    print("✅ Both servers are starting...")
    print("🌐 Frontend: http://localhost:8000")
    print("🔧 Backend: http://localhost:5000")
    print()
    print("Press Ctrl+C to stop both servers")
    print("=" * 40)
    
    try:
        # Keep the main thread alive
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n🛑 Shutting down servers...")
        print("✅ Servers stopped")

if __name__ == "__main__":
    sys.exit(main()) 