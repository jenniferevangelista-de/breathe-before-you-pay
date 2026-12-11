# 🏮 Breathe Before You Pay

**Scammers need you rushed and on the phone. This payment waits until you're neither.**

A risky instant payment (a new payee, a big amount, "urgent, don't tell anyone") does not go through right away. The app asks you to breathe with it for a little while. The **Pay** button only comes back when the camera sees two things:

1. 🫁 **Your breathing has settled.** Presage SmartSpectra reads your breathing rate from the camera. The guide starts at *your* pace and slows down from there.
2. 🤫 **Nobody is talking you through it.** SmartSpectra also sees when you are talking. A "bank manager" on speaker keeps you talking, and talking keeps the payment locked.

🌐 **Try the flow in a browser** (sample sessions, no camera): https://jenniferevangelista-de.github.io/breathe-before-you-pay/

Paying your cleaner, your daughter, the bakery? No pause at all. Only payments that look like a scam script get one.

> **Lúcia, 71, gets a call:** *"Grandma, it's me, I'm in jail. Send R$ 2,500 to my lawyer NOW and don't tell Mom."* She opens her bank app. The payment pauses. While the "lawyer" keeps talking on speaker, the lantern stays on the ground. She hangs up, breathes with the circle for half a minute, and the button that comes back first is **📞 Call Ana (daughter)**.

## How the signal decides

| Signal (SmartSpectra) | What it does here |
|---|---|
| Breathing rate | First 10 s: learns your current pace. Then the guide slows from your pace to about 60 % of it. "Settled" means at or below that for 15 s in a row. Already calm when you started? Staying calm is enough. |
| Talking | Any talking resets the 20 s "quiet line" timer. |
| Breathing trace | Drawn live so you can see your breath follow the guide. |
| Confidence | Readings under 50 are ignored. 20 s with no good reading switches to a plain 90 s timer, and the screen says why. |

All the rules are in [`src/gate.js`](src/gate.js) (about 120 lines, no SDK inside) and are tested in [`tests/gate.test.js`](tests/gate.test.js) on four sessions: *settles*, *scammer on the line*, *hangs up then settles*, *camera can't read*.

## Consent and data

- **The camera is off until you say yes.** The first risky payment asks: *"May I use the camera to follow your breathing?"* Say no and the pause is a plain 90-second timer.
- Frames go from the camera to the SmartSpectra SDK on this computer. No image, video or number is saved, sent or kept after the pause. The camera turns off when the pause ends.
- SDK telemetry is off (`enableTelemetry: false`). The API key is read from the environment and kept in memory, never written.
- The desktop app grants the camera (video only, never the microphone) to its own page only.
- No AI service, no account, no analytics.

## What it does not do

- ❌ **No diagnosis, no stress score, no health claim.** It is a breathing pause, nothing more. Pulse is read but never shown as a verdict.
- ❌ **It never blocks your money for good.** Type **I DECIDE TO PAY** and the button is back. Your money, your call.
- ❌ **Nothing is recorded or sent.** Frames go to the SDK on your computer. Telemetry is off. The key stays in memory.
- ❌ **It is not a real bank.** "Sample Bank", pretend money, a demo of a feature a real bank app could add.

## Accessibility

- Big type (20 px base), high contrast, 56 px buttons, full keyboard use, visible focus.
- 🔊 Voice guidance ("breathe in… slowly out") and spoken warnings, with a mute button.
- Everything important is also announced to screen readers (`aria-live`).
- Portuguese and English, one tap.
- Respects *reduced motion*.

## Run it

```bash
npm install
PRESAGE_API_KEY=your_key npm start    # desktop app, real camera
npm run replay                        # no camera: plays the sample sessions
npm run web                           # builds the camera-free page in web/
npm test                              # the gate and risk rules
```

`npx electron . --record video.mp4` (after `npm run build`) reads a recorded video through the real SDK and saves only the numbers to `sessions/recorded.json` (this is what the `read-video` workflow runs in CI).

## Built with

Presage SmartSpectra Node SDK (breathing rate and trace, talking, pulse) · Electron · plain JavaScript · esbuild.

MIT © Jennifer Evangelista
