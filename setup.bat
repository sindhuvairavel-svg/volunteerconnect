@echo off
cd /d "%~dp0"
echo === VolunteerConnect setup (needs internet, run once) ===
set PY=python
py -3.8 --version >nul 2>&1 && set PY=py -3.8
%PY% -c "import sys; sys.exit(0 if sys.version_info[:2]>=(3,8) else 1)" || goto nopython
if not exist venv %PY% -m venv venv || goto failed
venv\Scripts\python.exe -m pip install -r requirements.txt || goto failed
venv\Scripts\python.exe -c "import os,secrets; os.path.exists('.env') or open('.env','w').write(open('.env.example').read().replace('change-me',secrets.token_hex(32)))" || goto failed
venv\Scripts\python.exe manage.py makemigrations roster || goto failed
venv\Scripts\python.exe manage.py migrate || goto failed
venv\Scripts\python.exe manage.py seed || goto failed
echo.
echo Setup finished. Now double-click run.bat
pause
exit /b 0
:nopython
echo Python 3.8 was not found. Install Python 3.8.10 and tick "Add Python to PATH".
:failed
echo.
echo SETUP FAILED. Read the message above.
pause
exit /b 1
