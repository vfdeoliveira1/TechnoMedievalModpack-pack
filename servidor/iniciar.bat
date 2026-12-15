@echo off
rem Inicia o servidor TechnoMedieval. Atualiza os mods antes de cada inicio
rem e reinicia sozinho se o servidor cair. Para desligar de vez: digite "stop"
rem no console e depois feche esta janela (ou Ctrl+C durante a contagem).
title TechnoMedieval - servidor
cd /d "%~dp0"

set "JAVA="
for /d %%D in ("C:\Program Files\Eclipse Adoptium\jdk-17*") do set "JAVA=%%D\bin\java.exe"
if not defined JAVA (
    echo Java 17 nao encontrado. Rode o instalar.ps1 de novo.
    pause
    exit /b 1
)

:loop
echo [%date% %time%] Atualizando os mods...
"%JAVA%" -jar packwiz-installer-bootstrap.jar -g -s server https://raw.githubusercontent.com/vfdeoliveira1/TechnoMedievalModpack-pack/main/pack.toml
if errorlevel 1 echo Aviso: nao foi possivel atualizar os mods. Iniciando com os atuais.

echo [%date% %time%] Iniciando o servidor...
"%JAVA%" @user_jvm_args.txt @libraries/net/minecraftforge/forge/1.20.1-47.4.29/win_args.txt nogui

echo.
echo [%date% %time%] O servidor parou. Reiniciando em 15 segundos (Ctrl+C para cancelar)...
timeout /t 15
goto loop
