@echo off
cd /d "%~dp0"
venv\Scripts\python.exe manage.py test roster -v 2
pause
