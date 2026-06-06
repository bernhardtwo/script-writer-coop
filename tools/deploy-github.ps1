# deploy-github.ps1 — Crea el repo en GitHub, sube el proyecto y activa Pages.
# Requisitos: Git y GitHub CLI (gh) instalados y con sesión iniciada (gh auth login).
#
# Uso:  Abre PowerShell en la carpeta del proyecto y ejecuta:
#         powershell -ExecutionPolicy Bypass -File tools\deploy-github.ps1
#
# Parametros opcionales:
#   -RepoName  nombre del repositorio (por defecto: script-writer-coop)
#   -Private   crea el repo privado (Pages requiere plan de pago si es privado)

param(
  [string]$RepoName = "script-writer-coop",
  [switch]$Private
)

$ErrorActionPreference = "Stop"

# Ubicarse en la raíz del proyecto (carpeta padre de /tools)
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
Write-Host "Proyecto: $root" -ForegroundColor Cyan

# Verificar herramientas
foreach ($tool in @("git","gh")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "Falta '$tool'. Instálalo antes de continuar (winget install Git.Git / GitHub.cli)."
  }
}

# Verificar sesión de gh
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw "No hay sesión de GitHub. Ejecuta primero:  gh auth login" }

# Repo git local
if (-not (Test-Path ".git")) { git init | Out-Null }
git branch -M main
git add -A
# Commit solo si hay algo que confirmar
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git commit -m "Script Writer Coop: editor de guion colaborativo (v1)" | Out-Null
  Write-Host "Commit creado." -ForegroundColor Green
} else {
  Write-Host "No hay cambios nuevos que confirmar." -ForegroundColor Yellow
}

# Crear repo en GitHub y subir
$visibility = if ($Private) { "--private" } else { "--public" }
Write-Host "Creando repositorio '$RepoName' ($visibility) y subiendo..." -ForegroundColor Cyan
gh repo create $RepoName $visibility --source=. --remote=origin --push

$owner = (gh api user --jq .login).Trim()

# Activar GitHub Pages (rama main, carpeta raíz)
if (-not $Private) {
  Write-Host "Activando GitHub Pages..." -ForegroundColor Cyan
  try {
    '{"source":{"branch":"main","path":"/"}}' | gh api -X POST "repos/$owner/$RepoName/pages" --input - | Out-Null
  } catch {
    Write-Host "No se pudo activar Pages por API (quizá ya estaba activa). Revisa Settings -> Pages." -ForegroundColor Yellow
  }
  Start-Sleep -Seconds 2
  try {
    $url = gh api "repos/$owner/$RepoName/pages" --jq .html_url
    Write-Host "`nGitHub Pages: $url" -ForegroundColor Green
    Write-Host "(Puede tardar 1-2 minutos en estar disponible.)" -ForegroundColor Green
  } catch {
    Write-Host "Pages se está configurando. URL prevista: https://$owner.github.io/$RepoName/" -ForegroundColor Green
  }
} else {
  Write-Host "Repo privado: GitHub Pages gratis requiere repo público. Hazlo público para publicar la página." -ForegroundColor Yellow
}

Write-Host "`nRepositorio: https://github.com/$owner/$RepoName" -ForegroundColor Green
Write-Host "Listo." -ForegroundColor Green
