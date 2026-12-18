Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "PactVault v6.0 - Dual-Safe Deal Room (Backend + Frontend)" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\backend'; npm run build; npm run start"
Start-Sleep -Seconds 3
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\frontend'; npm run dev"

Write-Host "[OK] Backend API & SePay Webhook: http://localhost:4000/api/health" -ForegroundColor Green
Write-Host "[OK] Frontend Web App:            http://localhost:3000" -ForegroundColor Green
