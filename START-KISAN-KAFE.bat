@echo off
cd /d "%~dp0"
title Kisan Kafe
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org and run this again. & pause & exit /b)
start "" /b cmd /c "timeout /t 2 >nul & start http://localhost:4180/admin"
echo Keep this window open while you use the website.
node server.js
pause
