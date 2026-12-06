# Script khởi chạy nhanh toàn bộ hệ thống QLQS Đại đội 159 (SQL LocalDB + C# API + React Vite)
Write-Host "1. Đang bật dịch vụ SQL Server LocalDB (MSSQLLocalDB)..." -ForegroundColor Cyan
sqllocaldb start MSSQLLocalDB

Write-Host "2. Đang mở cửa sổ chạy Backend C# (.NET 9) tại http://127.0.0.1:4000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; dotnet run"

Write-Host "3. Đang mở cửa sổ chạy Frontend React + TailwindCSS tại http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev"

Write-Host "Hoàn tất! Đợi khoảng 5 giây rồi mở trình duyệt tại: http://localhost:5173" -ForegroundColor Yellow
