@echo off
echo 🌊 Welcome to DrainMaster!
echo ================================

echo 🚀 Starting Backend Server...
start "DrainMaster Backend" cmd /k "cd backend && python app.py"

echo ⏳ Waiting for backend to start...
timeout /t 5 /nobreak > nul

echo 🌐 Starting Frontend Server...
start "DrainMaster Frontend" cmd /k "cd frontend && python -m http.server 8000"

echo ⏳ Waiting for frontend to start...
timeout /t 3 /nobreak > nul

echo.
echo ✅ DrainMaster is starting up!
echo 📍 Backend API: http://localhost:5000
echo 🌐 Frontend: http://localhost:8000
echo 🔍 Health Check: http://localhost:5000/health
echo.
echo 🎉 DrainMaster is running!
echo Press any key to open the application in your browser...
pause > nul

start http://localhost:8000

echo.
echo 🌊 DrainMaster is now accessible at http://localhost:8000
echo Keep both terminal windows open to run the application.
echo.
pause 