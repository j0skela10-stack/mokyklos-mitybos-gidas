@echo off
chcp 65001 >nul
title Mokyklos mitybos gidas - Serveris (Pijus, Ignas, Dominykas)
echo ==============================================================
echo  Paleidziamas „Mokyklos mitybos gidas“ serveris...
echo  Atidarykite narsykle adresu: http://localhost:8080
echo ==============================================================
start "" http://localhost:8080
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
