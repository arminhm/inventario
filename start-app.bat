@echo off
REM Start MySQL service silently (may require admin). If it fails, Workbench will open so user can click the local instance.
net start MySQL80 >nul 2>&1

REM Open MySQL Workbench in background (path may vary)
start "MySQL Workbench" "C:\Program Files\MySQL\MySQL Workbench 8.0\MySQLWorkbench.exe"  >nul 2>&1

REM Start backend (opens a new terminal window and keeps it open)
start "Backend" cmd /k "cd /d C:\AplicacionWebInventario\AppInventario\Backend && npm install && npm run dev"

REM Start frontend (opens a new terminal window and keeps it open)
start "Frontend" cmd /k "cd /d C:\AplicacionWebInventario\AppInventario\frontend && npm install && npm start"

exit
