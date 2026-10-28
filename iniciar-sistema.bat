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
echo [0/2] Verificando processos anteriores...

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001 " ^| findstr "LISTENING" 2^>nul') do (
    echo      Finalizando processo antigo na porta 3001 - PID %%a
    taskkill /PID %%a /F >nul 2>&1
)

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173 " ^| findstr "LISTENING" 2^>nul') do (
    echo      Finalizando processo antigo na porta 5173 - PID %%a
    taskkill /PID %%a /F >nul 2>&1
)

:: Pausa de 2 segundos para liberar portas de forma segura
ping 127.0.0.1 -n 3 >nul

echo      Portas liberadas!
echo.

:: 2. Iniciar Backend
echo [1/2] Iniciando o Banco de Dados e Backend...
start "Backend (Servidor)" cmd /k "node backend\server.js"

:: 3. Iniciar Frontend (aberto na rede local, para o tablet e o celular na mesma rede Wi-Fi)
echo [2/2] Iniciando a Tela do Sistema (Frontend)...
start "Frontend (Tela)" cmd /k "cd frontend && npm run dev -- --host"

:: Pausa curta para os servidores subirem antes de abrir o navegador
ping 127.0.0.1 -n 4 >nul

echo.
echo ========================================================
echo SISTEMA PRONTO!
echo.
echo Neste computador, abra o navegador em:
echo http://localhost:5173
echo.
echo No tablet ou celular (na mesma rede Wi-Fi), use o endereco
echo da rede que o Vite mostrou na janela "Frontend (Tela)",
echo na linha "Network", parecido com http://192.168.x.x:5173
echo ========================================================

:: Abrir o navegador automaticamente no frontend
start http://localhost:5173

echo.
echo (Mantenha as janelas que abriram funcionando para
echo o sistema continuar no ar. Voce pode minimizar elas.)
echo.
pause
