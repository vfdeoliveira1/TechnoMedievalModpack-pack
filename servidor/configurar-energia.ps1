# Ajusta a energia do notebook para servir 24h na tomada:
# nao suspende, nao hiberna e fechar a tampa nao faz nada (apenas na tomada).
# Na bateria o comportamento continua o mesmo de antes.
# Uso: PowerShell como administrador -> powershell -ExecutionPolicy Bypass -File configurar-energia.ps1

powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 5
# Acao ao fechar a tampa na tomada: 0 = nao fazer nada
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0
powercfg /setactive SCHEME_CURRENT

Write-Host "Energia configurada: na tomada o notebook nao suspende e a tampa fechada nao desliga."
