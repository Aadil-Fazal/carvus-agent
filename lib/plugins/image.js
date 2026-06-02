import fs from "fs";
import path from "path";
import chalk from "chalk";

export async function runImage(args, rl, config, renderReplyAnimated, sleep) {
  const prompt = args;
  if (!prompt) {
    console.log(chalk.yellow("\n  ⚠ Please provide a description for the image: /image <prompt>\n"));
    return;
  }
  try {
    const encodedPrompt = encodeURIComponent(prompt);
    const imageUrl = `https://pollinations.ai/p/${encodedPrompt}?width=1024&height=1024&nologo=true`;

    const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
    let i = 0;
    const loader = setInterval(() => {
        process.stdout.write(`\r${chalk.hex(config.theme ? "#ff8a3d" : "#ff8a3d")(frames[i % frames.length])} ${chalk.white("Generating premium image: " + prompt.substring(0, 30) + "...")}`);
        i++;
    }, 80);

    const fetchImpl = (await import("node-fetch")).default;
    const response = await fetchImpl(imageUrl);
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    clearInterval(loader);

    const fileName = `generated_${Date.now()}.png`;
    const tempPath = path.join(process.cwd(), fileName);
    fs.writeFileSync(tempPath, buffer);

    process.stdout.write(`\r${chalk.hex("#8bd450")("✔")} ${chalk.white.bold("Image generated successfully!")}                \n`);
    console.log(chalk.gray(`  Path: ${chalk.white(fileName)}`));
    console.log(chalk.gray(`  Size: ${(buffer.length / 1024).toFixed(1)} KB\n`));

    // Auto-open the image
    const { exec } = await import("child_process");
    if (process.platform === "win32") {
      exec(`start "" "${tempPath}"`);
    } else if (process.platform === "darwin") {
      exec(`open "${tempPath}"`);
    } else {
      exec(`xdg-open "${tempPath}" 2>/dev/null`);
    }
  } catch (err) {
    process.stdout.write(`\n${chalk.red("✗")} Image generation failed: ${chalk.red(err.message)}\n`);
  }
}
