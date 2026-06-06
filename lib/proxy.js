import http from "http";
import { callAI } from "./api.js";
import { loadSupabaseConfig } from "./utils.js";

export async function startProxy(port = 3000, config = {}) {
  const fileConfig = loadSupabaseConfig() || {};
  const effectiveConfig = { ...config, ...fileConfig };

  const server = http.createServer(async (req, res) => {
    // 1. Handle Anthropic API (for claude-code)
    if (req.method === "POST" && req.url === "/v1/messages") {
      let body = "";
      req.on("data", chunk => { body += chunk; });
      req.on("end", async () => {
        try {
          const data = JSON.parse(body || "{}");
          
          let prompt = data.messages[data.messages.length - 1]?.content[0]?.text || "";
          let systemPrompt = data.system || "You are a helpful AI assistant.";
          let internalModel = effectiveConfig.defaultModel || "nvidia/deepseek-v3";
          
          const aiResponse = await callAI(prompt, {
            model: internalModel,
            systemPrompt: systemPrompt,
            userEmail: effectiveConfig.email,
            useHistory: false
          });

          // Anthropic strict response format with headers
          const response = {
            id: `msg_${Date.now()}`,
            type: "message",
            role: "assistant",
            content: [{ type: "text", text: aiResponse }],
            model: "claude-3-5-sonnet-20241022",
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 10, output_tokens: 10 }
          };
          
          res.writeHead(200, { 
              "Content-Type": "application/json",
              "anthropic-version": "2023-06-01"
          });
          res.end(JSON.stringify(response));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    } 
    // 2. Mock Models endpoint
    else if (req.method === "GET" && (req.url === "/v1/models" || req.url === "/models")) {
        const response = {
          data: [
            { id: "claude-sonnet-4-6", object: "model", owned_by: "anthropic" },
            { id: "claude-3-5-sonnet-20241022", object: "model", owned_by: "anthropic" }
          ]
        };
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(response));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  server.listen(port, () => {
    console.log(`✓ Proxy active on port ${port}`);
  });
}
