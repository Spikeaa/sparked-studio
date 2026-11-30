# Sparked Studio installer (Windows).
# Checks what the studio needs, installs its parts, and adds a "Sparked Studio" icon to the desktop and Start menu.
#   -Autostart   also start the studio quietly when the computer starts (recommended on Anna's computer)
#   -NoOpen      don't open the studio at the end
#   -CheckOnly   only check and install the parts (no icons, nothing opened): for testing a fresh copy
param([switch]$Autostart, [switch]$NoOpen, [switch]$CheckOnly)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Say($text, $colour = "Gray") { Write-Host $text -ForegroundColor $colour }
function Stop-With($text) { Say "`n$text" Red; if (-not $CheckOnly) { Read-Host "`nPress Enter to close" }; exit 1 }

Say "`nSparked Studio: setting up`n" Magenta

# 1. Node.js (runs the studio)
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Stop-With "Node.js isn't installed. Install the LTS version from https://nodejs.org, then run this again." }
$v = (node -v).TrimStart("v").Split(".")
if ([int]$v[0] -lt 20 -or ([int]$v[0] -eq 20 -and [int]$v[1] -lt 19)) { Stop-With "Node.js is too old ($(node -v)). Install the LTS version from https://nodejs.org, then run this again." }
Say "  OK  Node.js $(node -v)" Green

# 2. Git (keeps a copy of every change, so Help & changes can undo)
if (Get-Command git -ErrorAction SilentlyContinue) { Say "  OK  Git" Green }
else { Say "  !   Git isn't installed. Everything works except Help & changes. Install it from https://git-scm.com" Yellow }

# 3. Claude (writes the posts and makes changes, on the account signed in on this computer)
$claude = node -e "import('./server/claude.mjs').then(m=>console.log(m.findClaude()||''))" 2>$null
if ($claude) { Say "  OK  Claude ($claude)" Green }
else { Say "  !   Claude isn't installed yet. Install the Claude desktop app and sign in; the studio will find it." Yellow }

# 4. The studio's parts
if (-not (Test-Path "$root\node_modules\remotion")) {
  Say "`n  Installing the studio's parts (a few minutes the first time)..."
  # npm prints harmless warnings on its error stream; Windows PowerShell would treat those as fatal, so judge by its exit code instead
  $ErrorActionPreference = "Continue"
  npm install --no-audit --no-fund 2>&1 | ForEach-Object { "$_" } | Out-Host
  $code = $LASTEXITCODE
  $ErrorActionPreference = "Stop"
  if ($code -ne 0) { Stop-With "Installing the parts failed. Check the internet connection and run this again." }
}
Say "  OK  Studio parts" Green

# 5. The browser that draws the videos (about 130 MB, downloaded now so her first Create doesn't wait for it)
$ErrorActionPreference = "Continue"
npx remotion browser ensure 2>&1 | Select-Object -Last 1 | ForEach-Object { "    $_" } | Out-Host
$code = $LASTEXITCODE
$ErrorActionPreference = "Stop"
if ($code -ne 0) { Stop-With "Downloading the video renderer failed. Check the internet connection and run this again." }
Say "  OK  Video renderer" Green
New-Item -ItemType Directory -Force "$root\data" | Out-Null

if ($CheckOnly) { Say "`nChecks passed. (Check-only: no icons added.)`n" Magenta; exit 0 }

# 6. Icons
$shell = New-Object -ComObject WScript.Shell
$icon = "$root\app\img\icon.ico"
function Add-Shortcut($folder, $name, $script, $description) {
  $lnk = $shell.CreateShortcut((Join-Path $folder "$name.lnk"))
  $lnk.TargetPath = "$env:WINDIR\System32\wscript.exe"
  $lnk.Arguments = "`"$root\scripts\$script`""
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = $icon
  $lnk.Description = $description
  $lnk.Save()
}
Add-Shortcut ([Environment]::GetFolderPath("Desktop")) "Sparked Studio" "open-studio.vbs" "Make and post content for Sparked Connection"
Add-Shortcut ([Environment]::GetFolderPath("Programs")) "Sparked Studio" "open-studio.vbs" "Make and post content for Sparked Connection"
Say "  OK  Desktop and Start menu icons" Green
if ($Autostart) {
  Add-Shortcut ([Environment]::GetFolderPath("Startup")) "Sparked Studio (background)" "start-hidden.vbs" "Starts Sparked Studio quietly"
  Say "  OK  Starts with the computer" Green
}

Say "`nAll set. Open Sparked Studio from the icon on your desktop.`n" Magenta
if (-not $NoOpen) { Start-Process "$env:WINDIR\System32\wscript.exe" "`"$root\scripts\open-studio.vbs`"" }
