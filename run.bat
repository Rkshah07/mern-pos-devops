@echo off
echo ===================================================
echo   Starting NexPOS AI POS System (Standalone Local)
echo ===================================================

echo.
echo [1/3] Launching Node.js Backend API (Port 5000)...
start "NexPOS Backend" cmd /k "cd backend && npm install && npm start"

echo.
echo [2/3] Launching Python AI Service (Port 8000)...
start "NexPOS AI Service" cmd /k "cd ai-service && py -m pip install -r requirements.txt && py app/app.py"

echo.
echo [3/3] Launching React Frontend UI (Port 3000)...
start "NexPOS Frontend" cmd /k "cd frontend && npm install && npm run dev"

echo.
echo ===================================================
echo   All services are launching in separate windows!
echo   Open your browser at: http://localhost:3000
echo ===================================================
echo.
pause
