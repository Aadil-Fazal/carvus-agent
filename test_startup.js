import { runCli } from "./lib/core.js";

// Mocking process.argv to simulate startup
const argv = ["node", "carvus.js", "agent"];

try {
  console.log("Starting verification...");
  // We'll try to run the CLI and catch errors.
  // Note: Since this requires TTY/interactive input, 
  // we are testing if it at least initializes the core without immediate crashes.
  await runCli(argv);
  console.log("CLI initialized successfully.");
} catch (err) {
  console.error("Initialization failed:", err);
  process.exit(1);
}
