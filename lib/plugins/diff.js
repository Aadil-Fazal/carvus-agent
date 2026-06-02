import fs from "fs";
import path from "path";
import chalk from "chalk";

export async function runDiff(args, rl, config, renderReplyAnimated, sleep) {
  const [file1, file2] = args.split(" ");
  if (!file1 || !file2) {
    console.log(chalk.red("\n  Usage: /diff <file1> <file2>\n"));
    return;
  }

  const p1 = path.resolve(process.cwd(), file1);
  const p2 = path.resolve(process.cwd(), file2);

  if (!fs.existsSync(p1) || !fs.existsSync(p2)) {
    console.log(chalk.red("\n  One or both files do not exist.\n"));
    return;
  }

  const c1 = fs.readFileSync(p1, "utf8").split("\n");
  const c2 = fs.readFileSync(p2, "utf8").split("\n");

  console.log(chalk.bold(`\nDIFF: ${file1} <-> ${file2}\n`));

  const maxLines = Math.max(c1.length, c2.length);
  for (let i = 0; i < maxLines; i++) {
    const l1 = c1[i] || "";
    const l2 = c2[i] || "";
    if (l1 !== l2) {
      if (l1) console.log(chalk.red("- " + l1));
      if (l2) console.log(chalk.green("+ " + l2));
    } else {
      console.log(chalk.dim("  " + l1));
    }
  }
  console.log("");
}
