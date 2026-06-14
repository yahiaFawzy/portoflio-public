# ============================================================
# create-site-repo.ps1  — run once, then delete
# Creates public "site" repo on GitHub (site files only, NO admin)
# and pushes it. Admin stays local-only, never touches GitHub.
# ============================================================

$owner    = "yahiaFawzy"
$repoName = "site"

Write-Host ""
Write-Host "=== Creating public 'site' repo ===" -ForegroundColor Cyan
Write-Host "  Admin folder will NOT be included (stays local only)."
Write-Host ""

# Token input — masked, never written anywhere
$secureToken = Read-Host "Paste your GitHub token (input is hidden)" -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
)

# 1. Create the repo via GitHub API
Write-Host "Creating github.com/$owner/$repoName ..." -NoNewline
$headers = @{
  Authorization          = "Bearer $token"
  Accept                 = "application/vnd.github+json"
  "X-GitHub-Api-Version" = "2022-11-28"
}
$body = @{ name = $repoName; private = $false; auto_init = $false } | ConvertTo-Json

try {
  $resp      = Invoke-RestMethod -Method POST -Uri "https://api.github.com/user/repos" `
                 -Headers $headers -Body $body -ContentType "application/json"
  $remoteUrl = $resp.clone_url
  Write-Host " Created!" -ForegroundColor Green
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 422) {
    Write-Host " Already exists, continuing." -ForegroundColor Yellow
    $remoteUrl = "https://github.com/$owner/$repoName.git"
  } else {
    Write-Host " FAILED: $_" -ForegroundColor Red; exit 1
  }
}

# 2. Add remote (URL without token — safe to store in .git/config)
git remote remove site 2>$null
git remote add site $remoteUrl

# 3. Switch to the site branch (already has admin excluded)
git checkout site

# 4. Push — token embedded in URL just for this push, never saved
$authUrl = $remoteUrl -replace "https://", "https://$($token)@"
Write-Host "Pushing site files to github.com/$owner/$repoName ..." -NoNewline
git push $authUrl "site:main" --force 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
  Write-Host " Done!" -ForegroundColor Green
} else {
  Write-Host " FAILED — check token has Contents: write permission." -ForegroundColor Red
  git checkout master; exit 1
}

# 5. Back to master
git checkout master

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host " Done! What you have now:" -ForegroundColor Green
Write-Host ""
Write-Host "  LOCAL  admin/  ->  stays on your PC only (never on GitHub)"
Write-Host "  PUBLIC site    ->  github.com/$owner/$repoName  (site files only)"
Write-Host ""
Write-Host " LAST STEP — enable GitHub Pages:" -ForegroundColor Yellow
Write-Host "  1. Go to https://github.com/$owner/$repoName/settings/pages"
Write-Host "  2. Branch: main  |  Folder: / (root)  |  Save"
Write-Host "  3. Your live URL: https://$($owner.ToLower()).github.io/$repoName/"
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Delete this file now — it has no use after this run." -ForegroundColor DarkGray
