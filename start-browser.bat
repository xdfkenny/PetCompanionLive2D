@echo off
rem Launch the Live2D VTuber in browser mode.
cd /d "%~dp0"
start "" http://localhost:8787
node server.js
