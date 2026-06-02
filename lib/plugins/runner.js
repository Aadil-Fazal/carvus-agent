import { executeShellCommand } from "../utils.js";
import { callAI } from "../api.js";
import chalk from "chalk";

export async function runRunner(args, rl, config, renderReplyAnimated, sleep) {
    if (!args || !args.trim()) {
        args = await new Promise((r) => rl.question(chalk.yellow("\nEnter command to run under runner agent control > "), r));
    }
    if (!args || !args.trim()) return;

    console.log(chalk.hex("#ff8a3d")(`\n[COMMAND RUNNER AGENT] Running: \`${args}\`...\n`));

    const result = await executeShellCommand(args);
    if (result.success) {
        console.log(chalk.green(`\n✅ Command succeeded (Exit code 0)`));
        console.log(chalk.dim(result.output));
    } else {
        console.log(chalk.red(`\n❌ Command failed (Exit code 1/Error)`));
        console.log(chalk.dim(result.output));

        console.log(chalk.cyan("\n[COMMAND RUNNER AGENT] Diagnosing error and thinking of solutions..."));
        
        const diagnosticPrompt = `The following terminal command failed:
Command: ${args}

Output/Error:
${result.output}

Please explain why it failed, suggest the corrected command(s), and provide brief troubleshooting steps.`;

        const response = await callAI(diagnosticPrompt, { 
            model: config.defaultModel, 
            useHistory: false,
            userEmail: config.email 
        });
        await renderReplyAnimated(response, config);
    }
}
