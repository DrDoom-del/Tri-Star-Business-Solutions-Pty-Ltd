@echo off
REM Double-click to refresh data\specials.json, then upload the data folder to your site.
cd /d "%~dp0\..\.."
node tools\firstshop-sync\specials-sync.js
pause
