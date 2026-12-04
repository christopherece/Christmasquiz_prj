@echo off
title Christmas Game Night - keep this window open
cd /d "%~dp0"
start "" http://localhost:3000
node server.js
pause
