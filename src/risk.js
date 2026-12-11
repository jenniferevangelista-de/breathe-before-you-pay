// Is this payment one that scammers ask for? Pure rules, plain words, no network.
// Most payments are not risky and go straight through: the pause is only for the ones that look like a scam script.

const PRESSURE = {
  pt: ["urgente", "agora", "rapido", "imediat", "policia", "delegado", "sequestr", "preso", "presa", "acidente", "hospital",
    "multa", "bloque", "invadid", "segredo", "sigilo", "nao conte", "premio", "taxa para liberar", "liberar", "gift card",
    "cartao presente", "bitcoin", "cripto", "investimento garantido", "numero novo", "troquei de numero", "mae, sou eu", "pai, sou eu"],
  en: ["urgent", "right now", "immediately", "police", "arrest", "jail", "kidnap", "accident", "hospital", "fine", "blocked",
    "locked", "hacked", "secret", "don't tell", "dont tell", "prize", "release fee", "unlock fee", "gift card", "bitcoin",
    "crypto", "guaranteed return", "new number", "it's me", "its me"],
};

const fold = (s) => (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Words in the payment note (or the reason the person typed) that scam scripts use. */
export function pressureWords(text, lang = "pt") {
  const t = fold(text);
  const words = [...PRESSURE.pt, ...PRESSURE.en].map(fold);
  return [...new Set(words.filter((w) => t.includes(w)))];
}

/** The same words as they are written in the original text (accents kept), for display. */
export function asWritten(text, words) {
  const t = text ?? "", f = fold(t);
  return words.map((w) => { const i = f.indexOf(w); return i >= 0 && f.length === t.length ? t.slice(i, i + w.length) : w; });
}

/**
 * @param {{amount:number, note?:string, hour?:number, payee:{name:string, known?:boolean, addedDaysAgo?:number}}} pay
 * @param {{median?:number, max?:number}} usual what this person usually sends
 * @returns {{level:"none"|"medium"|"high", score:number, reasons:{id:string, words?:string[]}[]}}
 */
export function assess(pay, usual = {}) {
  const reasons = [];
  let score = 0;
  const add = (id, pts, extra) => { reasons.push({ id, ...extra }); score += pts; };
  const p = pay.payee ?? {};
  if (!p.known) add("new_payee", 1);
  if (p.addedDaysAgo !== undefined && p.addedDaysAgo < 1) add("added_today", 1);
  const median = usual.median ?? 0, max = usual.max ?? 0;
  if (median > 0 && pay.amount >= 3 * median) add("big_amount", 1);
  if (max > 0 && pay.amount > max) add("above_max", 1);
  const words = pressureWords(pay.note);
  if (words.length) add("pressure_words", 2, { words: asWritten(pay.note, words) });
  const h = pay.hour;
  if (h !== undefined && (h >= 22 || h < 6)) add("late_night", 1);
  // A known person, a normal amount, no pressure: no pause at all.
  const level = score >= 4 ? "high" : score >= 2 ? "medium" : "none";
  return { level, score, reasons };
}

/** How long the pause lasts at least, in seconds. */
export const minSeconds = (level) => (level === "high" ? 60 : level === "medium" ? 30 : 0);
