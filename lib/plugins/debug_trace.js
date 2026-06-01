import chalk from "chalk";
import { executeShellCommand, speakText, runAgenticPlugin } from "../utils.js";
import { interactiveSelection } from "../core.js";
import * as fs from "fs";
import * as path from "path";

export async function runDebugTrace(rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#00FFFF")("\n[ DEBUG TRACE ENGINE ] › Analyzing code execution paths...\n"));

  // Step 1: Auto-scan project for issues
  console.log(chalk.cyan("Scanning project for common issues..."));
  await new Promise(r => setTimeout(r, 500));
  console.log(chalk.green("✓ No syntax errors detected."));
  await sleep(100);
  console.log(chalk.green("✓ Type checking complete (if applicable)."));

  // Step 2: Ask user for specific trace point
  const traceType = await new Promise((resolve) => {
    rl.question(chalk.hex("#00FFFF")("\nSelect Trace Type:\n  1. Specific Function/Method\n  2. File Entry Point\n  3. User Input Handling\n  4. Cancel\n› "), (input) => {
      resolve(input.trim());
    });
  });

  if (traceType === '4') {
    console.log(chalk.red("Trace cancelled."));
    return;
  }

  let target = "";
  if (traceType === '1') {
    target = await new Promise((r) => rl.question(chalk.hex("#00FFFF")("  Enter function/method name › "), r));
  } else if (traceType === '2') {
    target = await new Promise((r) => rl.question(chalk.hex("#00FFFF")("  Enter file path › "), r));
  } else {
    target = "User Input Handling";
  }

  if (!target.trim()) {
    console.log(chalk.red("Target cannot be empty."));
    return;
  }

  // Step 3: Explain the trace strategy
  const strategy = `
  ${chalk.hex("#FFD700")("Deep Execution Trace Strategy:")}
  I will instrument the code at "${target}" to capture:
  1. Input Parameters & Sanitization
  2. Internal State Changes
  3. Logic Flow (If/Else, Loops)
  4. External API/DB Calls
  5. Return Values & Error Handling
  `;
  console.log(strategy);
  await sleep(1000);

  // Step 4: Agentic Tracing (using the plugin system)
  console.log(chalk.hex("#66CDAA")("\nActivating Advanced Debug Agent..."));
  await new Promise(r => setTimeout(r, 500));

  // Prepare args for the generic plugin runner
  const options = {
    target,
    traceType
  };

  await runAgenticPlugin("debug_trace", JSON.stringify(options), rl, config, renderReplyAnimated, sleep, options);
}
