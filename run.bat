@echo off
rem Launch the Live2D VTuber as a desktop app (frameless transparent window).
cd /d "%~dp0"
start "" "node_modules\electron\dist\electron.exe" .
