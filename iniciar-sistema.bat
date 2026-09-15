@echo off
title Controle de Boletos - Servidor
chcp 65001 >nul

echo ========================================================
echo        INICIANDO SISTEMA CONTROLE DE BOLETOS
echo ========================================================
echo.

cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

:: 1. Verificar e matar processos antigos nas portas usadas
echo [0/3] Verificando processos anteriores...

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001 " ^| findstr "LISTENING" 2^>nul') do (
    echo      Finalizando processo antigo na porta 3001 - PID %%a
    taskkill /PID %%a /F >nul 2>&1
)

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173 " ^| findstr "LISTENING" 2^>nul') do (
    echo      Finalizando processo antigo na porta 5173 - PID %%a
    taskkill /PID %%a /F >nul 2>&1
)

:: Matar cloudflared antigo se existir
taskkill /IM cloudflared.exe /F >nul 2>&1

:: Pausa de 2 segundos para liberar portas de forma segura
ping 127.0.0.1 -n 3 >nul

echo      Portas liberadas!
echo.

:: 2. Iniciar Backend
echo [1/3] Iniciando o Banco de Dados e Backend...
start "Backend (Servidor)" cmd /k "node backend\server.js"

:: 3. Iniciar Frontend
echo [2/3] Iniciando a Tela do Sistema (Frontend)...
start "Frontend (Tela)" cmd /k "cd frontend && npm run dev -- --host"

:: 4. Iniciar Túnel Cloudflare para acesso externo
echo [3/3] Criando Link Seguro para Acesso Remoto (Celular)...
if exist cloudflare.log del cloudflare.log
start "Link Remoto (Cloudflare)" /min cmd /c "npx -y cloudflared tunnel --protocol http2 --url http://localhost:5173 > cloudflare.log 2>&1"

echo.
echo Aguardando geracao do link seguro... (isso pode levar alguns segundos)

set RETRIES=0
set CLOUDFLARE_URL=

:wait_for_link
set /a RETRIES+=1
if %RETRIES% gtr 15 goto link_timeout

ping 127.0.0.1 -n 3 >nul

findstr /C:"https://" cloudflare.log 2>nul | findstr /C:"trycloudflare.com" >nul 2>&1
if %errorlevel% neq 0 goto wait_for_link

for /f "tokens=4" %%I in ('findstr "trycloudflare.com" cloudflare.log ^| findstr "https://"') do set CLOUDFLARE_URL=%%I

if "%CLOUDFLARE_URL%"=="" goto wait_for_link
goto show_success

:link_timeout
echo.
echo [AVISO] O link remoto demorou mais que o esperado ou nao ha conexao com o Cloudflare.
echo O sistema local continua funcionando 100%% normalmente!
goto ready_display

:show_success
echo.
echo ========================================================
echo TUDO PRONTO! O sistema esta rodando.
echo.
echo Para acessar NO SEU COMPUTADOR, abra o navegador em:
echo http://localhost:5173
echo.
echo Para acessar NO SEU CELULAR (ou fora de casa):
echo Acesse o link seguro abaixo:
echo %CLOUDFLARE_URL%
echo ========================================================
goto finish

:ready_display
echo.
echo ========================================================
echo SISTEMA PRONTO (MODO LOCAL)!
echo.
echo Para acessar NO SEU COMPUTADOR, abra o navegador em:
echo http://localhost:5173
echo ========================================================

:finish
:: Abrir o navegador automaticamente no frontend
start http://localhost:5173

echo.
echo (Mantenha as janelas que abriram funcionando para 
echo o sistema continuar no ar. Voce pode minimizar elas.)
echo.
pause
