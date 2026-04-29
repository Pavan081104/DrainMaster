#!/usr/bin/env python3
"""
DrainMaster Startup Script
Runs both backend and frontend servers for development
"""

import os
import sys
import subprocess
import time
import threading
import webbrowser
from pathlib import Path

def run_backend():
    """Run the Flask backend server"""
    print("🚀 Starting DrainMaster Backend...")
    
    # Change to backend directory
    backend_dir = os.path.join(os.getcwd(), "backend")
    os.chdir(backend_dir)
    
    # Install dependencies if requirements.txt exists and not already installed
    if os.path.exists("requirements.txt"):
        print("📦 Checking Python dependencies...")
        try:
            # Try to import key packages to see if they're installed
            import flask
            import pymongo
            import cloudinary
            print("✅ Dependencies already installed")
        except ImportError:
            print("📦 Installing missing Python dependencies...")
            subprocess.run([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"], check=True)
    
    # Start Flask server
    subprocess.run([sys.executable, "app.py"], check=True)

def run_frontend():
    """Run the frontend static server"""
    print("🌐 Starting DrainMaster Frontend...")
    
    # Change to frontend directory
    frontend_dir = os.path.join(os.getcwd(), "frontend")
    os.chdir(frontend_dir)
    
    # Start Python HTTP server
    subprocess.run([sys.executable, "-m", "http.server", "8000"], check=True)

def main():
    """Main startup function"""
    print("🌊 Welcome to DrainMaster!")
    print("=" * 50)
    
    # Check if we're in the right directory
    if not os.path.exists("backend") or not os.path.exists("frontend"):
        print("❌ Error: Please run this script from the drainmaster root directory")
        sys.exit(1)
    
    # Store original directory
    original_dir = os.getcwd()
    
    try:
        print("🌊 Welcome to DrainMaster!")
        print("=" * 50)
        
        # Start backend in a separate thread
        backend_thread = threading.Thread(target=run_backend, daemon=True)
        backend_thread.start()
        
        # Wait a moment for backend to start
        print("⏳ Waiting for backend to start...")
        time.sleep(5)
        
        # Start frontend in a separate thread
        frontend_thread = threading.Thread(target=run_frontend, daemon=True)
        frontend_thread.start()
        
        # Wait a moment for frontend to start
        print("⏳ Waiting for frontend to start...")
        time.sleep(3)
        
        print("\n✅ DrainMaster is starting up!")
        print("📍 Backend API: http://localhost:5000")
        print("🌐 Frontend: http://localhost:8000")
        print("🔍 Health Check: http://localhost:5000/health")
        print("\n⏳ Opening browser in 5 seconds...")
        
        # Open browser after a delay
        time.sleep(5)
        webbrowser.open("http://localhost:8000")
        
        print("\n🎉 DrainMaster is running!")
        print("Press Ctrl+C to stop all servers")
        
        # Keep the main thread alive
        while True:
            time.sleep(1)
            
    except KeyboardInterrupt:
        print("\n\n🛑 Shutting down DrainMaster...")
        print("✅ All servers stopped")
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)
    finally:
        # Return to original directory
        os.chdir(original_dir)

if __name__ == "__main__":
    main() 