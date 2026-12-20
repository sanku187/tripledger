@echo off
cd /d "%~dp0"
set PORT=3010
echo Open http://127.0.0.1:3010 in your browser. Leave this window open while using TripLedger.
node local-server.mjs
pause
