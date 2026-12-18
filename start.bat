@echo off
title Leader Kids - Bogcha Tizimi
echo Server ishga tushmoqda: http://localhost:5173
start "" http://localhost:5173
call npm.cmd run dev -- --host --port 5173
pause
