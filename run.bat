@echo off
echo Starting Property Dashboard...
echo.

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Start Flask application
echo Starting Flask server on http://localhost:5000
echo Press Ctrl+C to stop the server
echo.
python app.py

pause
