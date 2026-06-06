#!/usr/bin/env node

import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { loadSupabaseConfig } from "../lib/utils.js";
import { startProxy } from "../lib/proxy.js";
import chalk from "chalk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function run() {
  const args = process.argv.slice(2);
  const isConnect = args.includes("--connect");
  
  if (isConnect) {
    const config = loadSupabaseConfig() || {};
    const targetArgs = args.filter(a => a !== "--connect");
    const target = targetArgs.join(" ");
    
    if (!target) {
      console.log(chalk.red("  ⚠ Please provide a tool to connect (e.g., carvusagent claude-code --connect)"));
      process.exit(1);
    }

    console.log(chalk.hex("#ff8a3d")(`\n  🚀 Connecting Carvus to ${target}...\n`));
    const proxyPort = 3000;
    const server = await startProxy(proxyPort, config);

    const env = { 
      ...process.env, 
      ANTHROPIC_BASE_URL: `http://localhost:${proxyPort}/v1`, 
      OPENAI_BASE_URL: `http://localhost:${proxyPort}/v1`,
      CARVUS_PROXY_PORT: proxyPort.toString()
    };

    const [cmd, ...cmdArgs] = target.split(" ");
    const child = spawn(cmd, cmdArgs, { stdio: "inherit", shell: true, env });
    
    child.on("exit", (code) => {
      server.close();
      process.exit(code);
    });
  } else {
    // Normal agent pass or help
    console.log(chalk.hex("#ff8a3d")("\n  Carvus Agent Bridge"));
    console.log(chalk.dim("  Usage: carvusagent <tool> --connect"));
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
