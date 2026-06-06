import chalk from "chalk";
import { executeShellCommand } from "../utils.js";

export async function runOverlord(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#ff8a3d").bold("\n[ OVERLORD PROTOCOL ] › Initiating System-Level Awareness...\n"));

  const objectives = [
    { name: "Kernel Audit", cmd: "uname -a" },
    { name: "Network Mapping", cmd: "netstat -rn || route print" },
    { name: "User Privileges", cmd: "id || whoami /all" },
    { name: "Storage Topology", cmd: "df -h || wmic logicaldisk get caption,size,freespace" },
    { name: "Memory Footprint", cmd: "free -m || systeminfo | findstr /C:\"Total Physical Memory\"" }
  ];

  for (const obj of objectives) {
    console.log(chalk.dim(`  › Analyzing ${obj.name}...`));
    const res = await executeShellCommand(obj.cmd);
    if (res.success) {
      console.log(chalk.green(`    ✓ ${obj.name} mapped.`));
    } else {
      console.log(chalk.gray(`    ✗ ${obj.name} restricted.`));
    }
    await sleep(200);
  }

  console.log(chalk.hex("#8bd450")("\n  [SYNOPSIS] Environment deep-scanned. Overlord has established situational dominance."));
  console.log(chalk.dim("  All further actions will be context-aware and non-destructive."));
}
