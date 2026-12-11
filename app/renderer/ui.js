// The screens: a pretend bank's instant-payment form, the breathing pause, and the result.
// The same code runs in the desktop app (camera + SmartSpectra) and on the web page (replay of a sample session).
// `source.start({ onSample, onTrace })` feeds it; it never knows which one it got.

import { T, SCENARIOS, USUAL } from "../../src/i18n.js";
import { assess, minSeconds } from "../../src/risk.js";
import { createGate, update, view, override, guidePhase } from "../../src/gate.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function mountApp({ source, replay = false, sessions = null }) {
  const st = { lang: "pt", voice: true, pay: { ...SCENARIOS.grandson }, risk: null, gate: null, handle: null, trace: [], raf: 0, lastSaid: "", session: "hangs_up" };
  const t = (k) => T[st.lang][k] ?? k;
  const money = (v) => (st.lang === "pt" ? "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2 }));

  const say = (k) => {
    $("#live").textContent = t(k);
    if (!st.voice || !("speechSynthesis" in window) || st.lastSaid === k + st.lang) return;
    st.lastSaid = k + st.lang;
    const u = new SpeechSynthesisUtterance(t(k));
    u.lang = st.lang === "pt" ? "pt-BR" : "en-US"; u.rate = 0.85;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  };

  function chrome() {
    $("#bank").textContent = t("bank");
    $("#demo").textContent = t("demo");
    $("#btn-lang").textContent = t("lang");
    $("#btn-voice").textContent = (st.voice ? "🔊 " : "🔇 ") + t("voice");
    $("#privacy").textContent = t("privacy");
    $("#replay-note").hidden = !replay;
    $("#replay-note").textContent = t("replay_note");
    document.documentElement.lang = st.lang === "pt" ? "pt-BR" : "en";
  }

  function form() {
    stopPause();
    const p = st.pay;
    $("#screen").innerHTML = `
      <section class="card" aria-labelledby="h-pix">
        <h1 id="h-pix">${t("pix_title")}</h1>
        <div class="scen" role="group" aria-label="${t("scenarios")}">
          <span>${t("scenarios")}:</span>
          ${["grandson", "manager", "cleaner"].map((k) => `<button class="chip" data-sc="${k}">${t("sc_" + k)}</button>`).join("")}
        </div>
        <dl class="pix">
          <dt>${t("to")}</dt><dd><b>${esc(p.payee.name)}</b> <small class="${p.payee.known ? "ok" : "warn"}">${p.payee.known ? t("known") : t("new_payee")}</small></dd>
          <dt>${t("amount")}</dt><dd class="amt">${money(p.amount)}</dd>
          <dt>${t("note")}</dt><dd>“${esc(p.note)}”</dd>
        </dl>
        ${replay && sessions ? `<label class="sess">${t("pick_session")}: <select id="sess">${Object.keys(sessions).map((k) => `<option value="${k}" ${k === st.session ? "selected" : ""}>${t("s_" + k)}</option>`).join("")}</select></label>` : ""}
        <button id="btn-pay" class="big primary">${t("pay")}</button>
      </section>`;
    document.querySelectorAll("[data-sc]").forEach((b) => b.addEventListener("click", () => { st.pay = { ...SCENARIOS[b.dataset.sc] }; form(); }));
    $("#sess")?.addEventListener("change", (e) => { st.session = e.target.value; });
    $("#btn-pay").addEventListener("click", tryPay);
    $("#btn-pay").focus();
  }

  function tryPay() {
    st.risk = assess(st.pay, USUAL);
    if (st.risk.level === "none") return paid();
    pause();
  }

  function reasonsHtml() {
    return st.risk.reasons.map((r) => `<li>${t("r_" + r.id)}${r.words ? " <b>" + r.words.map(esc).join(", ") + "</b>" : ""}</li>`).join("");
  }

  function pause() {
    if (st.consent !== undefined) return startPause();
    $("#screen").innerHTML = `
      <section class="card" aria-labelledby="h-consent">
        <h1 id="h-consent" tabindex="-1">📷 ${t("consent_title")}</h1>
        <p>${t("consent_body")}</p>
        <div class="row">
          <button class="big primary" id="btn-yes">${t("consent_yes")}</button>
          <button class="big" id="btn-no">${t("consent_no")}</button>
        </div>
      </section>`;
    $("#btn-yes").addEventListener("click", () => { st.consent = true; startPause(); });
    $("#btn-no").addEventListener("click", () => { st.consent = false; startPause(); });
    $("#h-consent").focus();
  }

  // Without the camera, the gate gets only the clock: no readings, so it runs its honest 90 s timer.
  const clockSource = {
    async start({ onSample }) {
      const t0 = performance.now();
      const id = setInterval(() => onSample({ t: (performance.now() - t0) / 1000, breathingConf: 0 }), 500);
      return { async stop() { clearInterval(id); } };
    },
  };

  async function startPause() {
    st.gate = createGate({ level: st.risk.level, minSeconds: minSeconds(st.risk.level) });
    st.trace = [];
    $("#screen").innerHTML = `
      <section class="card pause" aria-labelledby="h-pause">
        <h1 id="h-pause">${t("pause_title")}</h1>
        <p class="sub">${t("pause_sub")}</p>
        <div class="stage">
          <div class="guide" aria-hidden="true"><div class="ring" id="ring"></div><div class="word" id="word"></div></div>
          <canvas id="breath" width="560" height="150" aria-hidden="true"></canvas>
          <div class="lantern" aria-hidden="true"><div class="sky"></div><div class="lamp" id="lamp">🏮</div></div>
        </div>
        <div class="meters">
          ${["time", "breath", "quiet"].map((k) => `<div class="meter"><span>${t("m_" + k)}</span><div class="bar"><i id="m-${k}"></i></div></div>`).join("")}
        </div>
        <p class="status" id="status">${t("learning")}</p>
        <p class="rates" id="rates"></p>
        <details class="why" open><summary>${t("why")}</summary><ul>${reasonsHtml()}</ul></details>
        <div class="row">
          <button class="big call" id="btn-call">📞 ${t("call")}</button>
          <button class="big" id="btn-cancel">${t("cancel")}</button>
        </div>
        <details class="decide"><summary>${t("decide")}</summary>
          <label>${t("decide_hint")} <input id="phrase" autocomplete="off" spellcheck="false"></label>
          <button id="btn-decide">${t("decide_ok")}</button>
        </details>
      </section>`;
    $("#btn-call").addEventListener("click", () => end("calling"));
    $("#btn-cancel").addEventListener("click", () => end("cancelled"));
    $("#btn-decide").addEventListener("click", () => { if (override(st.gate, $("#phrase").value, st.lang)) opened(); else $("#phrase").focus(); });
    $("#h-pause").focus?.();
    try {
      st.handle = await (st.consent ? source : clockSource).start({
        session: st.session,
        onSample: (s) => { if (!st.gate) return; update(st.gate, s); if (st.gate.phase === "open") opened(); },
        onTrace: (pts) => { st.trace.push(...pts); if (st.trace.length > 600) st.trace.splice(0, st.trace.length - 600); },
      });
    } catch (e) {
      $("#status").textContent = String(e.message || e);
    }
    loop();
  }

  function loop() {
    cancelAnimationFrame(st.raf);
    const t0 = performance.now();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = () => {
      if (!st.gate || st.gate.phase === "open") return;
      const v = view(st.gate);
      const ph = guidePhase((performance.now() - t0) / 1000, v.guide);
      const scale = 0.55 + 0.45 * ph.x;
      $("#ring").style.transform = reduce ? "none" : `scale(${scale})`;
      $("#word").textContent = ph.inhale ? t("inhale") : t("exhale");
      if (ph.inhale !== st.wasInhale && !v.talking && v.phase !== "learning") { st.wasInhale = ph.inhale; say(ph.inhale ? "say_in" : "say_out"); }
      for (const k of ["time", "breath", "quiet"]) {
        const val = k === "breath" ? (v.phase === "fallback" ? v.timer ?? 0 : v.calm) : k === "time" ? v.time : v.quiet;
        $("#m-" + k).style.width = Math.round(val * 100) + "%";
      }
      const progress = Math.min(v.time, v.phase === "fallback" ? v.timer ?? 0 : v.calm, v.quiet);
      $("#lamp").style.bottom = Math.round(4 + progress * 70) + "%";
      const msg = !st.consent ? "no_camera" : v.phase === "learning" ? "learning" : v.talking ? "talking" : v.phase === "fallback" ? "timer_note" : "quiet_ok";
      $("#status").textContent = t(msg);
      $("#status").className = "status " + (v.talking && st.consent ? "bad" : "");
      if (v.talking && st.consent) say("say_talk");
      $("#rates").textContent = v.rate == null ? "" :
        `${t("you")}: ${Math.round(v.rate)} · ${t("guide")}: ${Math.round(v.guide)} ${t("per_min")}`;
      drawTrace();
      st.raf = requestAnimationFrame(frame);
    };
    frame();
  }

  function drawTrace() {
    const c = $("#breath"); if (!c) return;
    const g = c.getContext("2d"), w = c.width, h = c.height, pts = st.trace.slice(-300);
    g.clearRect(0, 0, w, h);
    if (pts.length < 2) return;
    const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
    g.lineWidth = 4; g.strokeStyle = "#ffd27a"; g.lineJoin = "round"; g.beginPath();
    pts.forEach((p, i) => { const x = (i / (pts.length - 1)) * w, y = h - 10 - ((p.v - lo) / span) * (h - 20); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  }

  async function stopPause() {
    cancelAnimationFrame(st.raf);
    const h = st.handle; st.handle = null;
    if (h) await h.stop().catch(() => {});
  }

  async function opened() {
    const by = st.gate.openedBy;
    await stopPause();
    say("say_open");
    $("#screen").innerHTML = `
      <section class="card open" aria-labelledby="h-open">
        <div class="lamp-big" aria-hidden="true">🏮✨</div>
        <h1 id="h-open" tabindex="-1">${t("open_title")}</h1>
        <p>${t("open_" + by)}</p>
        <p class="tip">${t("open_tip")}</p>
        <div class="row">
          <button class="big primary" id="btn-paynow">${t("pay_now")} · ${money(st.pay.amount)}</button>
          <button class="big call" id="btn-callfirst">📞 ${t("call_first")}</button>
        </div>
      </section>`;
    $("#btn-paynow").addEventListener("click", paid);
    $("#btn-callfirst").addEventListener("click", () => end("calling"));
    $("#h-open").focus();
  }

  function paid() {
    stopPause();
    $("#screen").innerHTML = `
      <section class="card done" aria-labelledby="h-done">
        <h1 id="h-done" tabindex="-1">✅ ${t("paid")}</h1>
        <p class="amt">${money(st.pay.amount)} → ${esc(st.pay.payee.name)}</p>
        <p class="sub">${t("paid_sub")}</p>
        <button class="big" id="btn-again">${t("again")}</button>
      </section>`;
    $("#btn-again").addEventListener("click", form);
    $("#h-done").focus();
  }

  async function end(kind) {
    await stopPause();
    st.gate = null;
    $("#screen").innerHTML = `
      <section class="card done" aria-labelledby="h-end">
        <h1 id="h-end" tabindex="-1">${kind === "calling" ? "📞 " : "🛑 "}${t(kind)}</h1>
        <button class="big" id="btn-again">${t("again")}</button>
      </section>`;
    $("#btn-again").addEventListener("click", form);
    $("#h-end").focus();
  }

  $("#btn-lang").addEventListener("click", () => { st.lang = st.lang === "pt" ? "en" : "pt"; chrome(); if (!st.gate) form(); });
  $("#btn-voice").addEventListener("click", () => { st.voice = !st.voice; if (!st.voice) speechSynthesis?.cancel(); chrome(); });
  chrome();
  form();
  return st;
}
