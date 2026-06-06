// carvus@agent.bat – thin wrapper that forwards to the Node backend
@echo off
setlocal EnableDelayedExpansion

:: Combine all arguments into a single string (preserve quotes)
set "ARGS=%*"

:: Build JSON body – simple quoting (PowerShell will handle escape)
set "JSON={\"agent\":\"%1\",\"args\":\"%*\"}"

:: Remove the first argument (agent) from ARGS for the backend request
:: PowerShell will parse the JSON correctly
powershell -Command "
$body = @{
  agent = '\"%1\"';
  args = '\"%*\"';
} | ConvertTo-Json -Compress;
$response = Invoke-RestMethod -Method Post -Uri http://localhost:3001/run -ContentType 'application/json' -Body $body;
Write-Output ($response | ConvertTo-Json -Depth 5);
"

endlocal
