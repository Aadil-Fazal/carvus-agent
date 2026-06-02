import path from "path";
import { fileURLToPath } from "url";
import { exec } from "child_process";
import chalk from "chalk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runChess(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#FF7F50").bold("\n[ CARVUS CHESS PRO ] › Initializing standalone OS window...\n"));

  // Resolve absolute path relative to this plugin file
  const appPath = path.resolve(__dirname, "../../chess_app/index.html");
  
  // Use file:// URL format correctly for all platforms, including difficulty parameter
  const difficulty = (config.chessDifficulty || "Hard").toLowerCase();
  const url = `file://${appPath.replace(/\\/g, "/")}?difficulty=${difficulty}`;

  if (process.platform === "win32") {
    exec(`start "" "${url}"`);
  } else if (process.platform === "darwin") {
    exec(`open "${url}"`);
  } else {
    // For Linux, we still use the appPath directly if URL with params fails, 
    // but try the URL first to pass settings
    exec(`xdg-open "${url}" || xdg-open "${appPath}"`);
  }

  console.log(chalk.green(`✓ Chess Pro launched in a separate window.`));
  console.log(chalk.gray(`  Location: ${chalk.cyan(appPath)}`));
  console.log(chalk.gray(`  Engine: ${config.chessDifficulty || "Hard"} (Minimax + Alpha-Beta Pruning)`));
}
