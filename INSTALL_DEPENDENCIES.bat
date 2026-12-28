@echo off
setlocal
cd /d "%~dp0"
echo ===============================================
echo SISTEM ANALISIS RPT - PEMASANGAN DEPENDENCY
echo ===============================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum dipasang.
  echo Muat turun Node.js LTS: https://nodejs.org/en/download/
  echo Pasang Node.js, tutup dan buka semula VS Code, kemudian jalankan fail ini sekali lagi.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm tidak ditemui. Pasang semula Node.js LTS.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number); if(a<22||(a===22&&b<12)){console.error('Perlu Node.js 22.12 atau lebih baharu. Versi semasa: '+process.version);process.exit(1)} else console.log('Node.js '+process.version+' OK')"
if errorlevel 1 pause & exit /b 1
if not exist .env copy .env.example .env >nul
echo.
echo Memasang dependency mengikut package-lock.json. Sambungan Internet diperlukan.
npm ci
if errorlevel 1 (
  echo.
  echo Pemasangan gagal. Semak sambungan Internet atau cuba npm ci dalam terminal VS Code.
  pause
  exit /b 1
)
echo.
echo Pemasangan berjaya. Jalankan RUN_WEBAPP.bat untuk membuka aplikasi.
pause
