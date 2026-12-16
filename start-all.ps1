Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "🚀 Khởi động Hệ thống KèoChuẩn AI (Backend + Frontend)" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\backend'; npm run start"
Start-Sleep -Seconds 3
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\frontend'; npm run dev"

Write-Host "✅ Backend API & SePay Webhook: http://localhost:4000/api/health" -ForegroundColor Green
Write-Host "✅ Frontend Web App:            http://localhost:3000" -ForegroundColor Green
