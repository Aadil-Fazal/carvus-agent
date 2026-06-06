# Carvus Bridge Script (cb.ps1)
param(
    [Parameter(Mandatory=$true)][string]$tool,
    [Parameter(ValueFromRemainingArguments=$true)]$args
)

node "C:\Users\aadilfazal\Desktop\CARVUS CODE\bin\carvusagent.js" $tool --connect $args
