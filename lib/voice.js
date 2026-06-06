import fs from "fs";
import path from "path";
import os from "os";
import { spawn } from "child_process";
import { executeShellCommand } from "./utils.js";
import { callGroqTTS, callNvidiaTTS } from "./api.js";

let currentSpeechProcess = null;

export function stopSpeaking() {
  if (currentSpeechProcess) {
    try {
      if (process.platform === "win32") {
        spawn("taskkill", ["/F", "/T", "/PID", currentSpeechProcess.pid]);
      } else {
        currentSpeechProcess.kill();
      }
    } catch (e) {
      // ignore
    }
    currentSpeechProcess = null;
  }
}

export async function speakText(text) {
  stopSpeaking(); 

  const cleanText = text.replace(/[*_#`]/g, "").replace(/\n/g, " ").trim();
  if (!cleanText) return;

  try {
    let audioBuffer = await callNvidiaTTS(cleanText);
    if (!audioBuffer) audioBuffer = await callGroqTTS(cleanText);

    if (audioBuffer) {
      const tempAudio = path.join(os.tmpdir(), `carvus_voice_${Date.now()}.mp3`);
      fs.writeFileSync(tempAudio, audioBuffer);

      if (process.platform === "win32") {
        const cmd = `powershell -c "$m = New-Object -ComObject WMPlayer.OCX; $m.URL = '${tempAudio}'; $m.controls.play(); while($m.playState -ne 1){start-sleep -m 100}"`;
        currentSpeechProcess = spawn("powershell", ["-Command", cmd]);
      } else {
        const player = await executeShellCommand("which ffplay").then(r => r.success ? "ffplay" : "mpg123");
        const args = player === "ffplay" ? ["-nodisp", "-autoexit", tempAudio] : ["-q", tempAudio];
        currentSpeechProcess = spawn(player, args);
      }

      currentSpeechProcess.on("exit", () => {
        if (fs.existsSync(tempAudio)) {
            try { fs.unlinkSync(tempAudio); } catch(e) {}
        }
      });
      return;
    }
  } catch (err) {
    // fallback
  }

  try {
    if (process.platform === "win32") {
      const escaped = cleanText.replace(/'/g, "''").replace(/"/g, '""');
      const cmd = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Speak('${escaped}')`;
      currentSpeechProcess = spawn("powershell", ["-Command", cmd]);
    } else if (process.platform === "darwin") {
      currentSpeechProcess = spawn("say", [cleanText]);
    } else {
      currentSpeechProcess = spawn("spd-say", [cleanText]);
      currentSpeechProcess.on("exit", (code) => {
          if (code !== 0) {
              currentSpeechProcess = spawn("espeak", [cleanText]);
          }
      });
    }
  } catch (err) {
    // ignore
  }
}
