import fs from "fs";
import path from "path";
import os from "os";
import { executeShellCommand } from "./utils.js";
import { callGroqTTS } from "./api.js";

export async function speakText(text) {
  const cleanText = text.replace(/[*_#`]/g, "").replace(/\n/g, " ").trim();
  if (!cleanText) return;

  try {
    const audioBuffer = await callGroqTTS(cleanText);
    if (audioBuffer) {
      const tempAudio = path.join(os.tmpdir(), `carvus_voice_${Date.now()}.mp3`);
      fs.writeFileSync(tempAudio, audioBuffer);

      if (process.platform === "win32") {
        await executeShellCommand(`powershell -c "$m = New-Object -ComObject WMPlayer.OCX; $m.URL = '${tempAudio}'; $m.controls.play(); while($m.playState -ne 1){start-sleep -m 100}"`);
      } else {
        const player = await executeShellCommand("which ffplay").then(r => r.success ? "ffplay -nodisp -autoexit" : "mpg123 -q");
        await executeShellCommand(`${player} "${tempAudio}"`);
      }
      if (fs.existsSync(tempAudio)) fs.unlinkSync(tempAudio);
      return;
    }
  } catch (err) {
    // fallback
  }

  try {
    if (process.platform === "win32") {
      const escaped = cleanText.replace(/'/g, "''").replace(/"/g, '""');
      await executeShellCommand(`powershell -c "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Speak('${escaped}')"`);
    } else if (process.platform === "darwin") {
      await executeShellCommand(`say "${cleanText}"`);
    } else {
      const res = await executeShellCommand(`spd-say "${cleanText.replace(/"/g, '\\"')}"`);
      if (!res.success) {
        await executeShellCommand(`espeak "${cleanText.replace(/"/g, '\\"')}"`);
      }
    }
  } catch (err) {
    // ignore
  }
}
