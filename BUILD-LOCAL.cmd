@echo off
setlocal
cd /d "%~dp0"
echo Building website on this PC...
call npm run build
if errorlevel 1 (
  echo BUILD FAILED. Do not publish.
  pause
  exit /b 1
)
echo.
echo BUILD COMPLETE. Preview the local website before publishing.
echo This command does not upload or publish the website.
pause
