@echo off
cd /d "%~dp0"
echo For phone QR scanning: phone and laptop must use the same Wi-Fi.
echo Run ipconfig, then open http://YOUR-IPv4-ADDRESS:8000 on this laptop and on the phone.
echo Use only on a trusted network, for the demo.
venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000
pause
