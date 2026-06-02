import os from "os";
import chalk from "chalk";
import { executeShellCommand } from "../utils.js";

export async function runPerformance(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#00FF00").bold("\n[ SYSTEM PERFORMANCE AUDIT ] › Gathering metrics...\n"));

  const totalMem = (os.totalmem() / (1024 ** 3)).toFixed(2);
  const freeMem = (os.freemem() / (1024 ** 3)).toFixed(2);
  const cpuCount = os.cpus().length;
  const cpuModel = os.cpus()[0].model;
  const load = os.loadavg();

  console.log(chalk.white(`  CPU: ${chalk.green(cpuModel)} (${cpuCount} cores)`));
  console.log(chalk.white(`  RAM: ${chalk.green(freeMem + " GB")} free / ${totalMem} GB total`));
  console.log(chalk.white(`  Load (1/5/15m): ${chalk.green(load.join(" / "))}`));

  console.log(chalk.hex("#FF7F50").bold("\n[ PROJECT SIZE ]"));
  const res = await executeShellCommand("du -sh . --exclude=node_modules");
  console.log(chalk.white(`  Disk Usage: ${chalk.green(res.output.trim())} (excluding node_modules)`));

  const fileCount = await executeShellCommand("find . -type f -not -path \"*/node_modules/*\" | wc -l");
  console.log(chalk.white(`  Total Files: ${chalk.green(fileCount.output.trim())}`));

  console.log(chalk.gray("\n✓ Audit complete."));
}
