# Instala o servidor TechnoMedieval no notebook (Windows).
# Uso (PowerShell): powershell -ExecutionPolicy Bypass -File instalar.ps1 [-Pasta C:\TechnoMedievalServidor]
# Pode rodar de novo sem perder o mundo: so recria o que faltar.
param(
    [string]$Pasta = "C:\TechnoMedievalServidor"
)
$ErrorActionPreference = "Stop"

$Forge = "1.20.1-47.4.29"
$Base = "https://raw.githubusercontent.com/vfdeoliveira1/TechnoMedievalModpack-pack/main"
$ForgeUrl = "https://maven.minecraftforge.net/net/minecraftforge/forge/$Forge/forge-$Forge-installer.jar"
$BootstrapUrl = "https://github.com/packwiz/packwiz-installer-bootstrap/releases/latest/download/packwiz-installer-bootstrap.jar"

function Find-Java17 {
    Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -Filter "jdk-17*" -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending |
        ForEach-Object { Join-Path $_.FullName "bin\java.exe" } |
        Where-Object { Test-Path $_ } |
        Select-Object -First 1
}

Write-Host "== TechnoMedieval: instalacao do servidor em $Pasta =="

# 1. Java 17
$Java = Find-Java17
if (-not $Java) {
    Write-Host "Instalando Java 17 (Temurin) pelo winget... aceite a janela de permissao do Windows."
    winget install --id EclipseAdoptium.Temurin.17.JDK -e --silent --accept-package-agreements --accept-source-agreements
    $Java = Find-Java17
    if (-not $Java) { throw "Java 17 nao encontrado depois da instalacao." }
}
Write-Host "Java 17: $Java"

# 2. Pasta e Forge
New-Item -ItemType Directory -Force -Path $Pasta | Out-Null
Set-Location $Pasta
if (-not (Test-Path "libraries\net\minecraftforge\forge\$Forge")) {
    Write-Host "Baixando e instalando o Forge $Forge..."
    Invoke-WebRequest $ForgeUrl -OutFile "forge-installer.jar" -UseBasicParsing
    & $Java -jar forge-installer.jar --installServer
    if ($LASTEXITCODE -ne 0) { throw "Falha ao instalar o Forge." }
    Remove-Item forge-installer.jar, forge-installer.jar.log -ErrorAction SilentlyContinue
}

# 3. Atualizador do pack e scripts
Invoke-WebRequest $BootstrapUrl -OutFile "packwiz-installer-bootstrap.jar" -UseBasicParsing
Invoke-WebRequest "$Base/servidor/iniciar.bat" -OutFile "iniciar.bat" -UseBasicParsing
Invoke-WebRequest "$Base/servidor/configurar-energia.ps1" -OutFile "configurar-energia.ps1" -UseBasicParsing

# 4. Memoria (10 GB) e flags de GC
@"
-Xms10G
-Xmx10G
-XX:+UseG1GC
-XX:+ParallelRefProcEnabled
-XX:MaxGCPauseMillis=200
-XX:+UnlockExperimentalVMOptions
-XX:+DisableExplicitGC
-XX:+AlwaysPreTouch
-XX:G1NewSizePercent=30
-XX:G1MaxNewSizePercent=40
-XX:G1HeapRegionSize=8M
-XX:G1ReservePercent=20
-XX:G1HeapWastePercent=5
-XX:G1MixedGCCountTarget=4
-XX:InitiatingHeapOccupancyPercent=15
-XX:G1MixedGCLiveThresholdPercent=90
-XX:G1RSetUpdatingPauseIntervalMillis=5000
-XX:SurvivorRatio=32
-XX:+PerfDisableSharedMem
-XX:MaxTenuringThreshold=1
"@ | Set-Content -Encoding ascii "user_jvm_args.txt"

# 5. server.properties (so na primeira vez, para nao sobrescrever ajustes)
if (-not (Test-Path "server.properties")) {
    @"
motd=TechnoMedieval
view-distance=8
simulation-distance=6
max-players=10
allow-flight=true
spawn-protection=0
white-list=true
enforce-whitelist=true
online-mode=true
"@ | Set-Content -Encoding ascii "server.properties"
}

# 6. EULA do Minecraft
if (-not (Select-String -Path "eula.txt" -Pattern "eula=true" -Quiet -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Write-Host "Para rodar o servidor e preciso aceitar a EULA do Minecraft: https://aka.ms/MinecraftEULA"
    $r = Read-Host "Voce aceita a EULA? (s/n)"
    if ($r -match '^[sS]') {
        "eula=true" | Set-Content -Encoding ascii "eula.txt"
    } else {
        Write-Host "EULA nao aceita: o servidor nao vai iniciar ate eula.txt ter eula=true."
    }
}

Write-Host ""
Write-Host "Pronto! Para iniciar o servidor: abra $Pasta e de dois cliques em iniciar.bat"
