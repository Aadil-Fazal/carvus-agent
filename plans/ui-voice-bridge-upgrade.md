# Implementation Plan - Carvus CLI Aesthetic & Functional Upgrade

This plan outlines the steps to overhaul the Carvus CLI UI, improve the voice system using NVIDIA TTS, enable image generation in the agent, and implement the CLI bridge.

## 1. UI/UX Transformation
- **Action Icons**: Implement a consistent logging style using `✓` for successful operations (ReadFile, Shell, WriteFile).
- **Boxed Layouts**: Create utility functions for rendering "boxed" content for shell outputs and file diffs, matching the user's requested style.
- **Improved Diff Display**: Update the agent to show `✓ WriteFile <path> → Accepted (+X, -Y)` after a successful edit.
- **Fast Animated Startup**: Redesign `animateAgentBanner` in `lib/core.js` to be a high-fidelity, high-speed ASCII animation.

## 2. Voice & Image Integration
- **NVIDIA TTS**: Update `lib/voice.js` to use NVIDIA TTS models (checking for Riva or NIM-based audio endpoints).
- **Agent Image Generation**: Ensure `GENERATE_IMAGE` actions in `lib/plugins/agent.js` are correctly parsed and executed using the existing `image.js` plugin.
- **Brevity Protocol**: Update system prompts in `lib/api.js` to emphasize short, quick answers for simple queries.

## 3. CLI Bridge & Commands
- **Local API Proxy**: Implement `lib/proxy.js` to provide an OpenAI-compatible API that bridges other tools to Carvus models.
- **`carvusagent@` Command**: Create a new entry point that starts the proxy and spawns other CLI tools (e.g., `claude-code`) with the necessary environment variables.
- **`carvus pull`**: Implement logic in `lib/core.js` to install external CLI tools via npm.
- **`carvus ai models`**: Add a command to list available models directly.

## 4. Cleanup
- Remove `qwen_tts_demo/` and `test_voice.js`.
- Remove any redundant `.venv` or temporary files.

## Verification Plan
1. **UI Check**: Run several commands and `/agent` tasks to verify the new checkmark and boxed styling.
2. **Voice Check**: Test the new NVIDIA TTS with `/carvus-speak`.
3. **Image Check**: Ask the agent to "generate an image of a cybernetic raven" and verify execution.
4. **Bridge Check**: Run `carvusagent@ claude-code --connect` (mocking if necessary) to verify environment injection and proxy startup.
5. **Startup Check**: Restart the CLI to verify the new fast animation.
