// Desktop entry: the camera when a key is present, the sample replay otherwise (and with --replay).
import { mountApp } from "./ui.js";
import { cameraSource, readVideo } from "./camera.js";
import { replaySource } from "./replay.js";
import { SESSIONS } from "../../src/sample.js";

(async () => {
  const info = (await window.bbyp?.info?.()) ?? { replay: true };
  if (info.record) {   // CI: read a video through the real SDK, save the numbers, quit
    document.querySelector("#screen").textContent = "Reading " + info.record;
    try { await window.bbyp.save(await readVideo(info.record)); }
    catch (e) { await window.bbyp.save({ error: String(e.message || e) }); }
    return;
  }
  const source = info.replay ? replaySource() : cameraSource({ video: document.querySelector("#self") });
  document.querySelector("#self").hidden = info.replay;
  mountApp({ source, replay: info.replay, sessions: info.replay ? SESSIONS : null });
})();
