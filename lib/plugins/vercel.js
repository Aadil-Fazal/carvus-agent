import { executeShellCommand } from "../utils.js";
import chalk from "chalk";

export async function runVercel(args, rl, config, renderReplyAnimated, sleep) {
    console.log(chalk.cyan("\n[vercel] Checking deployment status...\n"));
    
    if (args === "deploy") {
        console.log(chalk.yellow("🚀 Starting Vercel deployment..."));
        const result = await executeShellCommand("vercel --prod");
        if (result.success) {
            console.log(chalk.green("\n✅ Deployment successful!"));
            console.log(chalk.dim(result.output));
        } else {
            console.log(chalk.red("\n❌ Deployment failed. Make sure 'vercel' CLI is installed and you are logged in."));
            console.log(chalk.dim(result.output));
        }
        return;
    }

    if (args === "link") {
        await executeShellCommand("vercel link");
        return;
    }

    const result = await executeShellCommand("vercel list");
    console.log(result.output);
    console.log(chalk.dim("\nAvailable sub-commands: /vercel deploy, /vercel link"));
}
