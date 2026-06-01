#!/usr/bin/env node

/**
 * Carvus Agent - AI-Powered CLI Coding Terminal
 * Entry Point
 * Copyright (c) 2024 Aadil Fazal
 * Licensed under the MIT License
 * https://github.com/Aadil-Fazal/carvus-agent
 */

import { runCli } from "../lib/core.js";

runCli(process.argv).catch(err => {
  console.error("\x1b[31m[Fatal Error]\x1b[0m", err.message || err);
  process.exit(1);
});
