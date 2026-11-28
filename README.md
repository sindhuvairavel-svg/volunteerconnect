# VolunteerConnect - Live Shift Planner (SRS 10, Django)

## Windows 7-ல் இயக்குவது
1. Windows 7 **Service Pack 1** தேவை. Windows Update-ம் செய்திருக்க வேண்டும்.
2. **Python 3.8.10** install செய்யுங்கள் (Windows 7-ஐ ஆதரிக்கும் கடைசி வரிசை 3.8). "Add Python to PATH" tick செய்யவும்.
   https://www.python.org/downloads/release/python-3810/
3. ZIP-ஐ extract செய்யுங்கள் (எ.கா. `C:\VolunteerConnect`).
4. `setup.bat` double-click (internet தேவை, ஒருமுறை மட்டும்).
5. `run.bat` double-click, பிறகு browser-ல் http://127.0.0.1:8000
6. Browser: Chrome 109 அல்லது Firefox ESR 115.
7. Tests: `test.bat`

## Demo logins (password: `Demo@12345`)
| User | Role |
|---|---|
| admin | Administrator (Django admin: /admin/) |
| organizer | Organizer |
| lead | Zone Lead (Main Gate) |
| arun, divya, karthik, meena | Volunteer |

Demo accounts are for local demonstration only. Seed data is dated relative to the day you run setup.
To start fresh: stop the server, delete `db.sqlite3`, run `setup.bat` again.

## Common problems
- *Python not found*: reinstall and tick "Add Python to PATH".
- *pip SSL / download error*: install Windows updates, check date and time, retry.
- *api-ms-win-crt...dll missing*: install update KB2999226 (Universal C Runtime).
- Page looks old after changes: press Ctrl+F5.

## QR check-in
Volunteer: turn a confirmed shift card -> "My QR code". Zone lead: scan with a phone
(start with `run_wifi.bat` and open the site by the laptop's IP address), or type the code in
the **Manage** tab. Check-in opens 60 minutes before the shift and closes 12 hours after it.
The demo shift "Gate Check-in (running now)" can be checked in right after setup (user: arun).

## Structure
- Backend: `config/`, `roster/` (`models.py`, `services.py` = rules, `stats.py`, `views.py`)
- Frontend: `templates/`, `static/css`, `static/js`
- Tests: `roster/tests/`   Docs: `docs/PROJECT_NOTES.md`

## Safe error pages
`DEBUG=1` in `.env` is for the local demo. To show the safe 403/404/500 pages, set `DEBUG=0`
and start with `venv\Scripts\python.exe manage.py runserver --insecure`.

## Migrations
`setup.bat` creates them with `makemigrations`. Keep `roster/migrations/0001_initial.py`
and commit it to Git; it is part of your submission.

## Credits and disclosure
- `roster/vendor/qrencoder.py`: QR encoder (Kazuhiko Arase / Open End AB, MIT licence),
  copied from the ReportLab package.
- Charts, PDF writer and UI are written for this project; no CDN is used.
- This code was prepared with AI assistance (Claude). The SRS requires you to declare this
  and to be able to explain and change the code yourself.
