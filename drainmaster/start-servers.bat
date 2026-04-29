@echo off
echo 🌊 Starting DrainMaster Servers...
echo ================================

echo 🚀 Starting Backend Server...
start "DrainMaster Backend" cmd /k "cd backend && python app.py"

echo ⏳ Waiting 3 seconds...
timeout /t 3 /nobreak > nul

echo 🌐 Starting Frontend Server...
start "DrainMaster Frontend" cmd /k "cd frontend && python -m http.server 8000"

echo ⏳ Waiting 2 seconds...
timeout /t 2 /nobreak > nul

echo.
echo ✅ DrainMaster Servers Started!
echo 📍 Backend: http://localhost:5000
echo 🌐 Frontend: http://localhost:8000
echo.
echo 🎉 Opening application in browser...
start http://localhost:8000

echo.
echo 🌊 DrainMaster is now running!
echo Keep both terminal windows open.
echo.
pause 