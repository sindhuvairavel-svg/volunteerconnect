@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:8000 in your browser. Close this window to stop.
venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
pause
