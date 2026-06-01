import fs from "fs";
import path from "path";
import chalk from "chalk";

export async function runView(args, rl, config, renderReplyAnimated, sleep) {
  const filePath = args.trim();
  if (!filePath) {
    console.log(chalk.red("  Usage: /view <file_path>"));
    return;
  }

  const fullPath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(fullPath)) {
    console.log(chalk.red(`  File not found: ${filePath}`));
    return;
  }

  const content = fs.readFileSync(fullPath, "utf8");
  console.log(chalk.hex("#ff8a3d").bold(`\n--- Viewing: ${filePath} ---\n`));
  console.log(content.split("\n").map((line, i) => `${chalk.dim((i + 1).toString().padStart(4))} ${line}`).join("\n"));
  console.log(chalk.hex("#ff8a3d").bold(`\n--- End of file ---\n`));
  
  await new Promise(r => rl.question(chalk.gray("  Press enter to return..."), r));
}
