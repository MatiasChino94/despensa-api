@echo off
cd /d "%~dp0"
if not exist logs mkdir logs
node scripts\backup.js >> logs\backup.log 2>&1
