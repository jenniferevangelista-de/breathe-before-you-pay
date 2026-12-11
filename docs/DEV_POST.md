---
title: Breathe Before You Pay: a scam payment waits until you're calm and off the phone
published: false
tags: devchallenge, presagechallenge, accessibility, security
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

## What I Built

**Scammers need you rushed and on the phone. Breathe Before You Pay holds a risky payment until you're neither.**

Lúcia is 71. Her phone rings: *"Grandma, it's me, I'm in jail. Send R$ 2,500 to my lawyer NOW and don't tell Mom."* She opens her bank app and types the amount.

In Brazil, that money leaves in seconds by **Pix**, the free instant payment used by over 150 million people (think Venmo, but everyone has it). Every scam script is built on the same two things: **hurry** and **a voice that keeps you talking**.

So the payment waits. A breathing guide appears. The **Pay** button only comes back when the camera sees that:

1. 🫁 **her breathing has settled**, measured against her own pace when the pause started; and
2. 🤫 **nobody is talking her through it.** While the "lawyer" talks on speaker, the lantern stays on the ground.

When it opens, the first button is **📞 Call Ana (daughter)**.

Paying the cleaner, the bakery or her daughter? No pause at all. Only payments that look like a scam script (a new payee, a big amount, "urgent", "don't tell") get one.

## Demo

🎥 VIDEO_LINK (2 min: the grandson scam with a scammer on speaker, then hanging up and settling)

🌐 Try the flow in a browser (sample sessions, no camera): https://jenniferevangelista-de.github.io/breathe-before-you-pay/

## Code

https://github.com/jenniferevangelista-de/breathe-before-you-pay. Setup is in the README: `npm install`, then `PRESAGE_API_KEY=... npm start`.

## How It Responds to Human Signals

| SmartSpectra signal | What happens on screen |
|---|---|
| **Breathing rate** | The first 10 s learn *your* pace. The guide circle starts there and slows to about 60 % of it. Fifteen seconds at or under that count as "settled". |
| **Talking** | Any talking resets a 20-second "quiet line" timer, and a red line says: *"Someone is talking. If they're asking for this money, hang up."* |
| **Breathing trace** | Your breath is drawn live next to the guide, so you can see yourself follow it. |
| **Confidence** | Readings under 50 are ignored. Twenty seconds without a good reading switches to a plain 90-second timer, and the screen says why (light, position). |

The decision lives in [`src/gate.js`](https://github.com/jenniferevangelista-de/breathe-before-you-pay/blob/main/src/gate.js): about 120 lines with no SDK inside, so it is tested on four sessions (*settles*, *scammer on the line*, *hangs up then settles*, *camera can't read*).

The SDK side is [`app/renderer/camera.js`](https://github.com/jenniferevangelista-de/breathe-before-you-pay/blob/main/app/renderer/camera.js). It runs `SmartSpectraSDK` in Electron's renderer with `useMediaStream`, requests breathing, talking and pulse metrics, decodes each `metrics` payload into a plain sample, and feeds the gate.

The same app can also read a recorded video headlessly (`--record`). A GitHub Action runs it with the real SDK and keeps only the numbers.

**Lessons I took from Round One's winners:**
- The signal has to **decide** something, not just be displayed.
- An honest fallback beats a fake reading.
- Consent comes first.

## Prize Categories

**Best Accessibility or Wellbeing Use.**
- **Who it's for:** older adults and anyone a phone scam has ever rushed.
- **What it addresses:** the moment between "the voice said hurry" and "the money is gone".
- **How it's designed for them:**
  - big type and 56 px buttons;
  - a voice that guides the breathing and warns when someone is talking (mutable);
  - screen-reader announcements and full keyboard use;
  - Portuguese and English;
  - reduced motion respected;
  - one plain sentence for every reason the payment paused.
- **Their money stays theirs:** typing *I DECIDE TO PAY* always unlocks it. The app slows the decision down; it never takes it away.

**Best Game or Interactive Experience** (also entering). It is a 30-second breathing game whose prize is your own clear head: a lantern rises as you settle and the line stays quiet.

## Consent and Data Handling

- **The camera is off until you say yes.** The first risky payment asks: *"May I use the camera to follow your breathing?"* Say no and the pause becomes a plain 90-second timer.
- Frames go from the camera to the SmartSpectra SDK on the same computer. **No image, video or number is stored, sent or retained.** The camera turns off when the pause ends.
- **SDK telemetry is off** (`enableTelemetry: false`). The API key comes from the environment and stays in memory.
- The camera permission is granted to the app's own page only, video only, never the microphone.
- No AI service, no account, no analytics.
- **This is not a medical device.** No diagnosis, no stress score, no health claim. Pulse is read but never shown as a verdict.
- "Sample Bank" is pretend money: the demo shows a feature a real bank app could add.
