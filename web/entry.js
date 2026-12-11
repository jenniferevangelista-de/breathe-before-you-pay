// Web entry: no camera, no SDK. Plays sample sessions so anyone can see the flow in a browser.
import { mountApp } from "../app/renderer/ui.js";
import { replaySource } from "../app/renderer/replay.js";
import { SESSIONS } from "../src/sample.js";

const speed = Number(new URLSearchParams(location.search).get("speed")) || 1;
mountApp({ source: replaySource({ speed }), replay: true, sessions: SESSIONS });
