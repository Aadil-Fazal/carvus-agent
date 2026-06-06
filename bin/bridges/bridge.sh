#!/bin/bash
# Generic bridge runner
CLI_NAME=$1
shift
node "C:\Users\aadilfazal\Desktop\CARVUS CODE\bin\carvusagent.js" $CLI_NAME --connect "$@"
