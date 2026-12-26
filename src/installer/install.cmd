@echo off
rem Windows: put this boot screen on a Creality K2, or take it off again.
rem Double-click it, or run:  install.cmd PRINTER_ADDRESS [restore]
rem It asks for the printer's root password once.
setlocal
cd /d "%~dp0"
set "PRINTER=%~1"
set "MODE=%~2"
if "%MODE%"=="" set "MODE=install"
set "BIN=%SystemRoot%\System32"
set "SSH=%BIN%\OpenSSH\ssh.exe"
if not exist "%SSH%" set "SSH=ssh.exe"

if not exist "boot-play\desc.txt" (
    echo The boot-play folder is missing. Right-click the zip file, choose
    echo Extract All, and start this file from the extracted folder.
    goto failed
)
where "%SSH%" >nul 2>nul || if not exist "%SSH%" (
    echo Windows' OpenSSH Client is missing. Add it under
    echo Settings, System, Optional features, then try again.
    goto failed
)
if "%PRINTER%"=="" set /p "PRINTER=Printer address, like 192.168.1.50: "
if "%PRINTER%"=="" goto failed

rem Klipper's own web address says whether a print is running
"%BIN%\curl.exe" -s -m 5 "http://%PRINTER%:7126/printer/objects/query?print_stats" 2>nul | "%BIN%\findstr.exe" /r /c:"\"state\": *\"printing\"" /c:"\"state\": *\"paused\"" >nul
if not errorlevel 1 (
    echo The printer is printing. Try again when it has finished.
    goto failed
)

echo Type the printer's root password when asked. Nothing shows while you type.
set "NEW=/mnt/UDISK/bootscreen/new"
"%BIN%\tar.exe" --format ustar -cf - boot-play frames.txt printer.sh | "%SSH%" "root@%PRINTER%" "rm -rf %NEW% && mkdir -p %NEW% && tar -xf - -C %NEW% && sh %NEW%/printer.sh %MODE%"
if errorlevel 1 goto failed
echo.
pause
exit /b 0

:failed
echo.
echo It did not finish.
pause
exit /b 1
