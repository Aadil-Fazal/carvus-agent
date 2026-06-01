import chalk from "chalk";
import { exec } from "child_process";
import readline from "readline";

const command = process.argv[2];

if (!command) {
  console.log(chalk.red("No command provided."));
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

process.stdout.write("\x1b[H\x1b[J");

const accent = chalk.hex("#ff8a3d");
const green = chalk.hex("#8bd450");
const red = chalk.hex("#ef4444");
const gray = chalk.hex("#8a8f98");
const width = Math.min(process.stdout.columns || 78, 86);
const line = "-".repeat(width);

console.log(accent(line));
console.log(`${accent("Carvus Agent")} ${gray("terminal executor")}`);
console.log(accent(line));
console.log(`\n  ${gray("running")} ${chalk.yellow(command)}\n`);

const child = exec(command);

child.stdout.on("data", (data) => {
  process.stdout.write(chalk.white(data));
});

child.stderr.on("data", (data) => {
  process.stdout.write(chalk.red(data));
});

child.on("close", (code) => {
  console.log(`\n${accent(line)}`);
  if (code === 0) {
    console.log(`${green("OK")} Command completed successfully.`);
  } else {
    console.log(`${red("FAILED")} Command exited with code ${code}.`);
  }
  console.log(accent(line));

  console.log(gray("\n  Press ENTER to return to Carvus Agent..."));
  rl.on("line", () => {
    rl.close();
    process.exit(0);
  });
});
