# Instala ou atualiza o app Treino no relógio, pelo Wi-Fi. Abra pelo "Instalar no relógio.cmd".
param([string]$Adb = '', [switch]$SoChave) # -SoChave: não instala, só manda a chave ("Mandar a chave para o relógio.cmd")
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$pacote = 'io.github.vivicius.treino'; $apk = Join-Path $PSScriptRoot '..\pronto\treino.apk'

function Show-Texto($t, $cor = 'Gray') { Write-Host $t -ForegroundColor $cor }
function Show-Titulo($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
function Invoke-Adb { (& $script:Adb @args 2>&1 | ForEach-Object { "$_" }) -join "`n" }
function Stop-Tudo($t, $codigo = 1) { Write-Host ''; Show-Texto $t 'Yellow'; if (-not $script:jaAberto) { [void](Invoke-Adb kill-server) }; Write-Host ''; [void](Read-Host 'Enter para fechar'); exit $codigo }

if (-not $Adb) {
  $c = Get-Command adb.exe -ErrorAction SilentlyContinue
  $lugares = @($(if ($c) { $c.Source }), "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Google.PlatformTools*\platform-tools\adb.exe", 'C:\Android\Sdk\platform-tools\adb.exe') | Where-Object { $_ }
  $Adb = $lugares | ForEach-Object { Get-Item $_ -ErrorAction SilentlyContinue } | Select-Object -First 1 -ExpandProperty FullName
}
$jaAberto = [bool](Get-Process adb -ErrorAction SilentlyContinue)
Show-Titulo 'Treino no relógio'
if (-not $Adb) { $jaAberto = $true; Stop-Tudo 'Falta a ferramenta que conversa com o relógio (Android Platform-Tools). Peça para o Claude instalar.' }
if (-not $SoChave -and -not (Test-Path $apk)) { Stop-Tudo 'Não achei o app montado (pronto\treino.apk). Peça para o Claude montar.' }

# o relógio ligado agora, e não um celular que esteja no cabo
function Get-Relogio {
  foreach ($l in (Invoke-Adb devices) -split "`n") {
    if ($l -match '^(\S+)\s+device\s*$') { $s = $Matches[1]; if ((Invoke-Adb -s $s shell getprop ro.build.characteristics) -match 'watch') { return $s } }
  }
}
# o relógio se anuncia no Wi-Fi; se der para achar sozinho, não precisa digitar o endereço
function Find-Endereco($tipo) {
  foreach ($vez in 1..4) {
    foreach ($l in (Invoke-Adb mdns services) -split "`n") { if ($l -match "_adb-tls-$tipo\._tcp\.?\s+(\d{1,3}(?:\.\d{1,3}){3}:\d+)") { return $Matches[1] } }
    Start-Sleep -Milliseconds 700
  }
}
function Read-Endereco($pergunta) {
  while ($true) { $e = "$(Read-Host $pergunta)" -replace '\s', ''; if ($e -match '^\d{1,3}(\.\d{1,3}){3}:\d{2,5}$') { return $e }; Show-Texto 'Não entendi. É assim, com os pontos e os dois-pontos: 192.168.0.50:41234' 'Yellow' }
}

Show-Texto 'Procurando o relógio...'
$rel = Get-Relogio
if (-not $rel) { $e = Find-Endereco 'connect'; if ($e) { [void](Invoke-Adb connect $e); Start-Sleep 1; $rel = Get-Relogio } }
while (-not $rel) {
  Show-Titulo 'No relógio'
  Show-Texto '1. Só na primeira vez: Configurações, Sobre o relógio, Software. Toque 5 vezes em "Versão do software".'
  Show-Texto '2. Configurações, Opções do desenvolvedor: ligue "Depuração ADB" e depois "Depuração sem fio".'
  Show-Texto '   O relógio e o PC precisam estar no mesmo Wi-Fi.'
  Show-Texto '3. Dentro de "Depuração sem fio", toque em "Parear novo dispositivo" e deixe essa tela aberta.'
  Write-Host ''
  [void](Read-Host 'Quando o código de 6 números aparecer, aperte Enter aqui')
  $e = Find-Endereco 'pairing'
  if ($e) { Show-Texto "Achei o relógio em $e." 'Green' } else { $e = Read-Endereco 'Digite o endereço que aparece junto do código' }
  $codigo = "$(Read-Host 'Digite o código de 6 números')" -replace '\D', ''
  $r = Invoke-Adb pair $e $codigo
  if ($r -notmatch 'Successfully paired') { Show-Texto 'Não deu certo. O código muda cada vez que a tela abre: volte uma tela no relógio, toque de novo em "Parear novo dispositivo" e vamos outra vez.' 'Yellow'; continue }
  Show-Texto 'Pareado.' 'Green'
  $e = Find-Endereco 'connect'
  if (-not $e) { $e = Read-Endereco 'Volte uma tela no relógio e digite o endereço da "Depuração sem fio" (o fim é outro)' }
  [void](Invoke-Adb connect $e); Start-Sleep 1; $rel = Get-Relogio
  if (-not $rel) { Show-Texto 'Pareou, mas não consegui conversar com o relógio. Veja se os dois estão no mesmo Wi-Fi e vamos outra vez.' 'Yellow' }
}

if ($SoChave) {
  if ((Invoke-Adb -s $rel shell pm path $pacote) -notmatch 'package:') { Stop-Tudo 'O Treino ainda não está neste relógio. Abra antes o "Instalar no relógio.cmd".' }
} else {
$sdk = 0; [void][int]::TryParse((Invoke-Adb -s $rel shell getprop ro.build.version.sdk).Trim(), [ref]$sdk)
if ($sdk -lt 34) { Stop-Tudo 'O sistema deste relógio é antigo demais para o app. Atualize o relógio e tente de novo.' }
Show-Titulo "Instalando no $((Invoke-Adb -s $rel shell getprop ro.product.model).Trim())"
Show-Texto 'Pelo Wi-Fi pode levar uns 2 minutos. Deixe o relógio por perto, com a tela acesa.'
$r = Invoke-Adb -s $rel install -r $apk
if ($r -match 'UPDATE_INCOMPATIBLE') { Stop-Tudo 'Já existe um Treino no relógio assinado com outra chave. Apague o app no relógio e rode de novo. Antes, abra o app com internet para ele enviar os treinos que faltam.' }
if ($r -notmatch 'Success') { Stop-Tudo "O relógio não aceitou. Mostre esta mensagem para o Claude:`n$r" }
Show-Texto 'Instalado.' 'Green'
Show-Texto 'Preparando para abrir rápido...'
[void](Invoke-Adb -s $rel shell cmd package compile -m speed -f $pacote)
[void](Invoke-Adb -s $rel shell am start -n "$pacote/.MainActivity")
}

Show-Titulo 'Ligar na nuvem'
Show-Texto 'No site do Treino, em Ajustes, toque em "Copiar a chave para o relógio". Depois volte aqui.'
Show-Texto 'Se o relógio já estava ligado na nuvem, pode pular.'
while ($true) {
  if ("$(Read-Host 'Enter para mandar a chave copiada, ou P para pular')" -match '^\s*p') { break }
  $k = "$(Get-Clipboard -Raw)".Trim()
  if ($k -notmatch '^(ghp|github_pat)_[A-Za-z0-9_]{20,}$') { Show-Texto 'O que está copiado não é a chave. Copie de novo no site.' 'Yellow'; continue }
  # vai pela entrada do programa, para a chave não aparecer na tela nem na lista de programas do PC
  # o tr tira o que não é da chave: com o chcp 65001 do .cmd, o PowerShell põe 3 bytes invisíveis (BOM) na frente
  $r = ($k | & $Adb -s $rel shell "read -r k; k=`$(printf %s `$k | tr -cd A-Za-z0-9_); am broadcast --include-stopped-packages -n $pacote/.ChaveReceiver --es chave `$k" 2>&1 | ForEach-Object { "$_" }) -join "`n"
  if ($r -match 'result=1') { Set-Clipboard -Value ' '; Show-Texto 'Chave guardada no relógio, e apagada da área de transferência do PC.' 'Green'; break }
  Show-Texto 'O relógio não guardou a chave. Aperte Enter para tentar de novo. Se repetir, mostre esta resposta para o Claude:' 'Yellow'; Show-Texto ($r -replace '(ghp|github_pat)_\w+', '(chave)')
}
Show-Titulo 'Pronto'
Show-Texto 'O Treino está na lista de apps do relógio. No primeiro treino ele pede licença para batimentos, atividade e avisos: toque em Permitir nas três.'
Show-Texto 'Para poupar bateria, desligue a "Depuração sem fio" no relógio.'
[void](Invoke-Adb disconnect $rel) # só o relógio: não mexe em celular ligado na mesma ferramenta
Stop-Tudo 'Bom treino!' 0
