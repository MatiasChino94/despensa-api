@echo off
cd /d "%~dp0"
if not exist logs mkdir logs
node src\server.js >> logs\server.log 2>&1
