@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum dipasang. Jalankan INSTALL_DEPENDENCIES.bat dahulu.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Dependency belum dipasang. Jalankan INSTALL_DEPENDENCIES.bat dahulu.
  pause
  exit /b 1
)
if not exist .env copy .env.example .env >nul
echo Sistem Analisis RPT sedang dimulakan...
echo Selepas Vite sedia, buka http://127.0.0.1:5173
npm run dev
