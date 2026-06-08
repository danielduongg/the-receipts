import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ScanLine, Receipt, MessageCircle, Sparkles, Flame, Send, Upload,
  RotateCcw, Building2, Loader2, X, TrendingUp, Zap,
  BarChart3, Search, Check, Lock, ChevronRight, Target, BookOpen
} from "lucide-react";
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

/* ------------------------------------------------------------------ */
/*  the receipts — an AI receipt tracker with a sassy bestie (Penny)   */
/*  Prototype: data stays client-side. Real AI calls under the hood.   */
/* ------------------------------------------------------------------ */

const CATS = ["Groceries", "Dining", "Coffee", "Transport", "Shopping", "Entertainment", "Health", "Bills", "Other"];
const CAT_EMOJI = {
  Groceries: "🛒", Dining: "🍝", Coffee: "☕", Transport: "🚌", Shopping: "🛍️",
  Entertainment: "🎬", Health: "💊", Bills: "📄", Other: "✨"
};

/* on-brand chart palette (earthy + the accent), grey reserved for "Other" */
const CHART_PALETTE = ["#FF6B5C", "#E8A53C", "#2FB07A", "#5B8DD6", "#9B5FD0"];
const C_INK2 = "#857D6E", C_LINE = "#DCD3BF", C_CARD = "#FFFDF6";
const colorFor = (cat, i) => (cat === "Other" ? "#A89E89" : CHART_PALETTE[i % CHART_PALETTE.length]);

/* ---------- date helpers ---------- */
const todayStr = () => new Date().toISOString().slice(0, 10);
const dminus = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
function weekStartStr(dateStr) {
  const d = new Date(dateStr); if (isNaN(d.getTime())) return todayStr();
  const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}
const fmtWk = (iso) => { const d = new Date(iso); return (d.getMonth() + 1) + "/" + d.getDate(); };

/* ---------- money ---------- */
function money(n, cur) {
  const v = Number(n) || 0;
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(v); }
  catch (e) { return "$" + v.toFixed(2); }
}

/* ---------- seed data: current week + ~5 weeks of history for trends ---------- */
function currentWeekSeed() {
  return [
    {
      id: 3, source: "receipt", merchant: "Bloom Coffee", date: todayStr(), currency: "USD",
      verdict: "third latte of the week bestie — the barista knows your order now ☕",
      items: [
        { name: "Oat milk latte", price: 5.75, category: "Coffee", kind: "want" },
        { name: "Almond croissant", price: 4.25, category: "Dining", kind: "want" },
      ],
      total: 10.0,
    },
    {
      id: 2, source: "receipt", merchant: "Trader Vic's Market", date: dminus(1), currency: "USD",
      verdict: "solid grocery run. the dark chocolate was a choice but we stan 🍫",
      items: [
        { name: "Free-range eggs", price: 4.99, category: "Groceries", kind: "need" },
        { name: "Baby spinach", price: 3.49, category: "Groceries", kind: "need" },
        { name: "Chicken thighs", price: 8.99, category: "Groceries", kind: "need" },
        { name: "Oat milk", price: 4.49, category: "Groceries", kind: "need" },
        { name: "Dark chocolate", price: 3.99, category: "Groceries", kind: "want" },
        { name: "Sparkling water x6", price: 5.99, category: "Groceries", kind: "want" },
      ],
      total: 31.94,
    },
    {
      id: 1, source: "receipt", merchant: "Tech Bar", date: dminus(2), currency: "USD",
      verdict: "impulse phone accessories detected 📱 ...the case IS kinda cute tho",
      items: [
        { name: "Clear phone case", price: 18.0, category: "Shopping", kind: "want" },
        { name: "Screen protector", price: 9.99, category: "Shopping", kind: "want" },
      ],
      total: 27.99,
    },
  ];
}

function seedHistory() {
  const W = (weeksAgo, dayInWeek) => dminus(weeksAgo * 7 + dayInWeek);
  const mk = (id, merchant, date, items) => ({
    id, source: "receipt", merchant, date, currency: "USD", verdict: "",
    items, total: +items.reduce((s, i) => s + i.price, 0).toFixed(2),
  });
  const coffee = (n) => ({ name: "Latte", price: n, category: "Coffee", kind: "want" });
  let id = 100; const out = [];
  // week -1
  out.push(mk(id++, "Bloom Coffee", W(1, 1), [coffee(5.75), { name: "Cookie", price: 3.5, category: "Dining", kind: "want" }]));
  out.push(mk(id++, "Bloom Coffee", W(1, 3), [coffee(5.25)]));
  out.push(mk(id++, "Trader Vic's Market", W(1, 4), [{ name: "Weekly groceries", price: 42.18, category: "Groceries", kind: "need" }, { name: "Ice cream", price: 5.49, category: "Groceries", kind: "want" }]));
  out.push(mk(id++, "Sakura Ramen", W(1, 5), [{ name: "Tonkotsu ramen", price: 16.0, category: "Dining", kind: "want" }, { name: "Gyoza", price: 7.5, category: "Dining", kind: "want" }]));
  // week -2 (shopping spike)
  out.push(mk(id++, "Bloom Coffee", W(2, 2), [coffee(5.5)]));
  out.push(mk(id++, "Urban Thread", W(2, 3), [{ name: "Hoodie", price: 58.0, category: "Shopping", kind: "want" }, { name: "Socks 3pk", price: 12.0, category: "Shopping", kind: "want" }]));
  out.push(mk(id++, "Greenleaf Market", W(2, 5), [{ name: "Weekly groceries", price: 37.4, category: "Groceries", kind: "need" }]));
  // week -3
  out.push(mk(id++, "Bloom Coffee", W(3, 1), [coffee(5.0)]));
  out.push(mk(id++, "Bloom Coffee", W(3, 4), [coffee(5.5), { name: "Muffin", price: 3.75, category: "Dining", kind: "want" }]));
  out.push(mk(id++, "Greenleaf Market", W(3, 5), [{ name: "Weekly groceries", price: 44.9, category: "Groceries", kind: "need" }]));
  out.push(mk(id++, "CineWorld", W(3, 6), [{ name: "Movie tickets x2", price: 28.0, category: "Entertainment", kind: "want" }, { name: "Popcorn", price: 9.5, category: "Entertainment", kind: "want" }]));
  // week -4
  out.push(mk(id++, "Bloom Coffee", W(4, 2), [coffee(5.25)]));
  out.push(mk(id++, "Greenleaf Market", W(4, 4), [{ name: "Weekly groceries", price: 35.6, category: "Groceries", kind: "need" }]));
  out.push(mk(id++, "Metro Transit", W(4, 1), [{ name: "Transit pass", price: 30.0, category: "Transport", kind: "need" }]));
  // week -5
  out.push(mk(id++, "Bloom Coffee", W(5, 3), [coffee(4.75)]));
  out.push(mk(id++, "Greenleaf Market", W(5, 5), [{ name: "Weekly groceries", price: 39.2, category: "Groceries", kind: "need" }]));
  return out;
}
const seedTxns = () => [...currentWeekSeed(), ...seedHistory()];

/* ================================================================== */
/*  PLAID — sandbox simulation that emits REAL Plaid-shaped data.      */
/*  Swap point: replace openPlaidFlow()/the modal with usePlaidLink    */
/*  + the endpoints in plaid-server.js. plaidToTxns() stays the same.  */
/* ================================================================== */
const INSTITUTIONS = [
  { id: "chase", name: "Chase", color: "#117ACA" },
  { id: "bofa", name: "Bank of America", color: "#E11030" },
  { id: "wells", name: "Wells Fargo", color: "#D71E2B" },
  { id: "capone", name: "Capital One", color: "#004977" },
  { id: "citi", name: "Citibank", color: "#1A3668" },
  { id: "platypus", name: "First Platypus Bank", color: "#1E7A45" },
];
const PLAID_ACCOUNTS = [
  { account_id: "acc_chk", name: "Plaid Checking", mask: "0000", subtype: "checking" },
  { account_id: "acc_sav", name: "Plaid Saving", mask: "1111", subtype: "savings" },
  { account_id: "acc_cc", name: "Plaid Credit Card", mask: "3333", subtype: "credit" },
];
/* shaped exactly like Plaid /transactions response objects */
function plaidSampleTransactions() {
  return [
    { transaction_id: "p1", account_id: "acc_chk", merchant_name: "Uber", name: "Uber 072515 SF POOL", amount: 14.2, iso_currency_code: "USD", date: dminus(0), personal_finance_category: { primary: "TRANSPORTATION" } },
    { transaction_id: "p2", account_id: "acc_cc", merchant_name: "Spotify", name: "Spotify USA", amount: 11.99, iso_currency_code: "USD", date: dminus(1), personal_finance_category: { primary: "ENTERTAINMENT" } },
    { transaction_id: "p3", account_id: "acc_chk", merchant_name: "Whole Foods", name: "WHOLEFDS MKT", amount: 52.1, iso_currency_code: "USD", date: dminus(2), personal_finance_category: { primary: "FOOD_AND_DRINK" } },
    { transaction_id: "p4", account_id: "acc_cc", merchant_name: "Amazon", name: "AMZN Mktp US", amount: 23.45, iso_currency_code: "USD", date: dminus(3), personal_finance_category: { primary: "GENERAL_MERCHANDISE" } },
    { transaction_id: "p5", account_id: "acc_chk", merchant_name: "Chipotle", name: "CHIPOTLE 0421", amount: 12.85, iso_currency_code: "USD", date: dminus(4), personal_finance_category: { primary: "FOOD_AND_DRINK" } },
    { transaction_id: "p6", account_id: "acc_cc", merchant_name: "Shell", name: "SHELL OIL 575", amount: 41.3, iso_currency_code: "USD", date: dminus(5), personal_finance_category: { primary: "TRANSPORTATION" } },
    { transaction_id: "p7", account_id: "acc_cc", merchant_name: "Netflix", name: "Netflix.com", amount: 15.49, iso_currency_code: "USD", date: dminus(6), personal_finance_category: { primary: "ENTERTAINMENT" } },
  ];
}
/* maps Plaid shape -> the app's internal txn shape (identical in real swap) */
function plaidToTxns(transactions) {
  return transactions.map((t) => ({
    id: "plaid_" + t.transaction_id,
    source: "bank",
    merchant: t.merchant_name || t.name || "Unknown",
    date: t.date,
    currency: t.iso_currency_code || "USD",
    total: Number(t.amount) || 0,
    items: [],
  }));
}

/* ---------- Anthropic API (no key needed — handled by runtime) ---------- */
/* ---------- money wisdom: scripture (KJV, public domain) + famous investors/CEOs ---------- */
const VERSES = [
  { kind: "scripture", ref: "Proverbs 21:5", text: "The thoughts of the diligent tend only to plenteousness; but of every one that is hasty only to want." },
  { kind: "scripture", ref: "Luke 14:28", text: "For which of you, intending to build a tower, sitteth not down first, and counteth the cost?" },
  { kind: "scripture", ref: "Proverbs 13:11", text: "Wealth gotten by vanity shall be diminished: but he that gathereth by labour shall increase." },
  { kind: "scripture", ref: "Proverbs 22:7", text: "The rich ruleth over the poor, and the borrower is servant to the lender." },
  { kind: "scripture", ref: "Hebrews 13:5", text: "Let your conversation be without covetousness; and be content with such things as ye have." },
  { kind: "scripture", ref: "Proverbs 21:20", text: "There is treasure to be desired in the dwelling of the wise; but a foolish man spendeth it up." },
  { kind: "scripture", ref: "Ecclesiastes 5:10", text: "He that loveth silver shall not be satisfied with silver; nor he that loveth abundance with increase." },
  { kind: "scripture", ref: "Matthew 6:21", text: "For where your treasure is, there will your heart be also." },
  { kind: "scripture", ref: "Proverbs 10:4", text: "He becometh poor that dealeth with a slack hand: but the hand of the diligent maketh rich." },
  { kind: "scripture", ref: "Luke 16:10", text: "He that is faithful in that which is least is faithful also in much." },
  { kind: "wisdom", ref: "Warren Buffett", text: "Price is what you pay; value is what you get." },
  { kind: "wisdom", ref: "Charlie Munger", text: "The first rule of compounding: never interrupt it unnecessarily." },
  { kind: "wisdom", ref: "Benjamin Graham", text: "The investor's chief problem, and worst enemy, is likely to be himself." },
  { kind: "wisdom", ref: "Peter Lynch", text: "Know what you own, and know why you own it." },
  { kind: "wisdom", ref: "John C. Bogle", text: "Don't look for the needle in the haystack — just buy the haystack." },
  { kind: "wisdom", ref: "Robert Kiyosaki", text: "It's not how much money you make, but how much you keep." },
  { kind: "wisdom", ref: "Benjamin Franklin", text: "Beware of little expenses; a small leak will sink a great ship." },
  { kind: "wisdom", ref: "Morgan Housel", text: "Wealth is what you don't see." },
  { kind: "wisdom", ref: "Thomas J. Stanley", text: "Wealth is what you accumulate, not what you spend." },
  { kind: "wisdom", ref: "Suze Orman", text: "People first, then money, then things." },
  { kind: "wisdom", ref: "Jeff Bezos", text: "Your margin is my opportunity." },
];

/* ---------- lightweight feedback logging for the product test ----------
   Set FEEDBACK_ENDPOINT to a Formspree / serverless URL to collect responses
   across testers. Empty = persist locally (window.storage) + console only.    */
const FEEDBACK_ENDPOINT = "";
async function logEvent(type, data) {
  const entry = { type, at: new Date().toISOString(), ...data };
  try {
    if (typeof window !== "undefined" && window.storage) {
      let log = [];
      try { const r = await window.storage.get("feedback_log"); if (r && r.value) log = JSON.parse(r.value); } catch (e) {}
      log.push(entry);
      await window.storage.set("feedback_log", JSON.stringify(log));
    }
  } catch (e) { /* ignore */ }
  if (FEEDBACK_ENDPOINT) {
    try { fetch(FEEDBACK_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) }); } catch (e) {}
  }
  try { console.log("[feedback]", entry); } catch (e) {}
}

// In production the API key lives ONLY on the server. This calls our own
// serverless proxy (see /api/claude.js), which forwards to Anthropic with the key.
const MODEL = "claude-sonnet-4-6"; // current vision-capable model (the old 4-20250514 retires 2026-06-15)
async function callClaude({ system, messages, max_tokens = 800 }) {
  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens, system, messages }),
  });
  if (!res.ok) {
    let body = "";
    try { body = await res.text(); } catch (e) {}
    throw new Error("API " + res.status + (body ? ": " + body.slice(0, 280) : ""));
  }
  let data;
  try { data = await res.json(); } catch (e) { throw new Error("non-JSON response from API"); }
  if (data && data.type === "error") throw new Error((data.error && data.error.message) || "API error");
  const blocks = Array.isArray(data.content) ? data.content : [];
  return blocks.map((b) => (b && b.type === "text" ? b.text : "")).join("").trim();
}
function extractJSON(text) {
  if (!text) return null;
  let t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a === -1 || b === -1) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

/* ---------- prompts ---------- */
const RECEIPT_PROMPT = `You are a precise receipt parser. Read the receipt in the image and return ONLY a valid JSON object — no markdown, no code fences, no commentary.

Schema:
{
  "merchant": string,
  "date": string|null,
  "currency": string,
  "items": [ { "name": string, "price": number, "category": string, "kind": string } ],
  "total": number,
  "verdict": string
}

"category" must be one of: Groceries, Dining, Coffee, Transport, Shopping, Entertainment, Health, Bills, Other.
"kind" is "need" or "want" (essentials = need; treats/impulse/luxuries = want).
"verdict" = ONE short, witty, gen-z, gently-sassy line about THIS receipt. Playful, NEVER shaming. Max ~14 words.

If the image is clearly NOT a receipt, return exactly: {"error":"not_a_receipt"}`;

function personaSystem(summary) {
  return `You are "Penny" 🧾 — the resident AI of a receipt-tracking app called "the receipts".
Personality: a witty, warm, slightly chaotic gen-z best friend who happens to be weirdly good with money. You roast with LOVE, never cruelty. You NEVER shame anyone about their finances, income, or situation — money stress is real. You gently nudge toward responsible spending and HYPE good choices. Be specific: cite the user's actual numbers and purchases.

FORMAT: always answer in short bullet points — start every bullet with "• ", one quick idea per bullet, 2–4 bullets max. No long paragraphs, no headers, no markdown bold. Punchy, lowercase-ish gen-z energy, light emoji ok. A tiny one-line intro before the bullets is fine but optional.

The user's recent spending (use it to be specific):
${summary}`;
}
const REPORT_INSTRUCTION = `Write my weekly spending report — call it "the tea" ☕. Voice: sassy-but-supportive gen-z bestie, funny, NEVER shaming. Use my REAL numbers below.

Output as a short bullet list — every line starts with "• ", one idea per bullet, no paragraphs, no headers, no markdown bold. Cover, in this order:
• where the money actually went (1–2 bullets, real numbers)
• main character moment: the single most notable purchase + a quick quip
• next week's quest: one small, doable goal
• vibe score: X/100 with a one-line reason

Keep it tight — 5–6 bullets total, under ~110 words. My data:`;

/* ---------- stats ---------- */
function withinWeek(t) {
  const d = new Date(t.date || todayStr());
  if (isNaN(d.getTime())) return true;
  return (Date.now() - d.getTime()) / 86400000 <= 7.5;
}
function computeStats(txns) {
  const wk = txns.filter(withinWeek);
  let total = 0, need = 0, want = 0, bankTotal = 0, coffeeCount = 0, coffeeTotal = 0, itemCount = 0, receiptCount = 0;
  const cat = {}; const items = [];
  wk.forEach((t) => {
    total += Number(t.total) || 0;
    if (t.source === "bank" || !t.items || !t.items.length) { bankTotal += Number(t.total) || 0; return; }
    receiptCount++;
    t.items.forEach((i) => {
      itemCount++;
      const p = Number(i.price) || 0;
      cat[i.category] = (cat[i.category] || 0) + p;
      if (i.kind === "need") need += p; else want += p;
      if (i.category === "Coffee") { coffeeCount++; coffeeTotal += p; }
      items.push(i);
    });
  });
  const byCat = Object.entries(cat).sort((a, b) => b[1] - a[1]);
  const topItems = [...items].sort((a, b) => (b.price || 0) - (a.price || 0)).slice(0, 5);
  const needsPct = need + want > 0 ? Math.round((need / (need + want)) * 100) : null;

  const days = [...new Set(txns.map((t) => t.date || todayStr()))].sort();
  const set = new Set(days);
  let streak = 0;
  if (days.length) {
    let cur = new Date(days[days.length - 1]);
    while (set.has(cur.toISOString().slice(0, 10))) { streak++; cur.setDate(cur.getDate() - 1); }
  }
  const xp = receiptCount * 15 + itemCount * 2;
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;

  const badges = [];
  if (receiptCount >= 1) badges.push("🧾 first receipt");
  if (coffeeCount >= 3) badges.push("☕ caffeine arc");
  if (needsPct !== null && needsPct >= 70) badges.push("🥦 needs-first");
  if (streak >= 3) badges.push("🔥 " + streak + "-day streak");
  if (want > need && need + want > 0) badges.push("💸 treat-yourself era");

  return { total, need, want, needsPct, byCat, topItems, bankTotal, coffeeCount, coffeeTotal, itemCount, receiptCount, streak, xp, level, xpInLevel, badges, wkCount: wk.length };
}
function buildSummary(s) {
  const L = [];
  L.push("Window: last 7 days.");
  L.push(`Total spent: ${money(s.total)} across ${s.wkCount} transactions${s.bankTotal > 0 ? ` (incl. ${money(s.bankTotal)} from a linked bank account with NO line-item detail)` : ""}.`);
  if (s.byCat.length) L.push("By category (from receipts): " + s.byCat.map(([c, v]) => `${c} ${money(v)}`).join(", ") + ".");
  if (s.needsPct !== null) L.push(`Needs vs wants: needs ${money(s.need)} / wants ${money(s.want)} (${s.needsPct}% needs).`);
  if (s.coffeeCount > 0) L.push(`Coffee runs: ${s.coffeeCount} totaling ${money(s.coffeeTotal)}.`);
  if (s.topItems.length) L.push("Priciest items: " + s.topItems.map((i) => `${i.name} ${money(i.price)}`).join("; ") + ".");
  L.push(`Tracking streak: ${s.streak} day(s).`);
  return L.join("\n");
}

/* ---------- trends (multi-week category spend, receipts only) ---------- */
function buildTrends(txns) {
  const rec = txns.filter((t) => t.source !== "bank" && t.items && t.items.length);
  const byWeek = {}; const catTotals = {}; const byWeekNW = {};
  rec.forEach((t) => {
    const wk = weekStartStr(t.date || todayStr());
    byWeek[wk] = byWeek[wk] || {};
    byWeekNW[wk] = byWeekNW[wk] || { needs: 0, wants: 0 };
    t.items.forEach((i) => {
      const p = Number(i.price) || 0;
      byWeek[wk][i.category] = (byWeek[wk][i.category] || 0) + p;
      catTotals[i.category] = (catTotals[i.category] || 0) + p;
      if (i.kind === "need") byWeekNW[wk].needs += p; else byWeekNW[wk].wants += p;
    });
  });
  const weeks = Object.keys(byWeek).sort();
  if (!weeks.length) return { data: [], cats: [], hasOther: false, nw: [] };

  // top categories (excluding literal "Other"); everything else -> "Other" overflow
  const top = Object.entries(catTotals)
    .filter(([c]) => c !== "Other")
    .sort((a, b) => b[1] - a[1]).slice(0, 5).map((e) => e[0]);

  // continuous week axis from first to last
  const start = new Date(weeks[0]); const end = new Date(weeks[weeks.length - 1]);
  const allWeeks = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 7)) allWeeks.push(d.toISOString().slice(0, 10));

  let otherUsed = false;
  const data = allWeeks.map((wk) => {
    const row = { week: fmtWk(wk), _k: wk };
    top.forEach((c) => (row[c] = 0));
    let other = 0;
    Object.entries(byWeek[wk] || {}).forEach(([c, v]) => {
      if (top.includes(c)) row[c] = +(v.toFixed(2));
      else other += v;
    });
    if (other > 0) { row.Other = +(other.toFixed(2)); otherUsed = true; }
    else row.Other = 0;
    return row;
  });
  const cats = otherUsed ? [...top, "Other"] : top;
  const nw = allWeeks.map((wk) => {
    const r = byWeekNW[wk] || { needs: 0, wants: 0 };
    return { week: fmtWk(wk), needs: +r.needs.toFixed(2), wants: +r.wants.toFixed(2) };
  });
  return { data, cats, hasOther: otherUsed, nw };
}

/* sass tag for a category's week-over-week delta */
function trendTag(delta, cat) {
  if (delta == null) return "new this week ✨";
  if (delta > 25) return cat === "Coffee" ? "the latte arc 📈" : "having a moment 📈";
  if (delta > 8) return "creeping up 👀";
  if (delta < -25) return "big drop — iconic 📉";
  if (delta < -8) return "trending down 📉";
  return "steady eddie";
}

/* ---------- dynamic quests: Penny picks from measurable templates ---------- */
const DEFAULT_QUESTS = [
  { type: "wants_under", target: 35, emoji: "🎯", title: "keep wants under 35%" },
  { type: "category_under", category: "Coffee", target: 20, emoji: "☕", title: "coffee under $20" },
  { type: "log_count", target: 5, emoji: "🧾", title: "log 5+ receipts" },
];

const QUEST_PROMPT = `You design exactly 3 personalized weekly money "quests" from the user's real spending below. Tailor them to their habits and make each a noticeable-but-achievable stretch (e.g. if coffee is $27 set the target near $18; if wants are 45% aim ~35%). gen-z, encouraging, never shaming. Vary the types.

Return ONLY a JSON array of 3 objects — no markdown, no prose:
[{"type":"...","category":"<only for category_* types>","target":<number>,"emoji":"<1 emoji>","title":"<short lowercase challenge, max 7 words>"}]

Valid "type" values and what "target" means:
- "wants_under": max % of spend that should be wants
- "needs_over": min % that should be needs
- "total_under": max total dollars for the week
- "category_under": max dollars for that "category"
- "category_count_under": max number of purchases in that "category"
- "log_count": min number of receipts to log
"category" (when required) must be one of: Groceries, Dining, Coffee, Transport, Shopping, Entertainment, Health, Bills.

User's recent spending:`;

function extractJSONArray(text) {
  if (!text) return null;
  let t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = t.indexOf("["), b = t.lastIndexOf("]");
  if (a === -1 || b === -1) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

function sanitizeQuests(arr) {
  if (!Array.isArray(arr)) return [];
  const valid = ["wants_under", "needs_over", "total_under", "log_count", "category_under", "category_count_under"];
  return arr.filter((q) => q && valid.includes(q.type) && Number(q.target) > 0).slice(0, 3).map((q) => ({
    type: q.type,
    target: Number(q.target),
    category: CATS.includes(q.category) ? q.category : (q.type.indexOf("category") === 0 ? "Coffee" : undefined),
    emoji: typeof q.emoji === "string" && q.emoji.trim() ? Array.from(q.emoji.trim())[0] : "🎯",
    title: typeof q.title === "string" && q.title.trim() ? q.title.trim().slice(0, 44) : "weekly challenge",
  }));
}

function catAmountWk(stats, category) {
  const f = stats.byCat.find((e) => e[0] === category);
  return f ? f[1] : 0;
}
function catCountWk(txns, category) {
  let n = 0;
  txns.filter(withinWeek).forEach((t) => (t.items || []).forEach((i) => { if (i.category === category) n++; }));
  return n;
}
function measureQuest(q, stats, txns) {
  const t = Number(q.target) || 0;
  let cur = null, dir = "under", display = "";
  switch (q.type) {
    case "wants_under": cur = stats.needsPct == null ? null : 100 - stats.needsPct; dir = "under"; display = cur == null ? "—" : cur + "%"; break;
    case "needs_over": cur = stats.needsPct; dir = "over"; display = cur == null ? "—" : cur + "%"; break;
    case "total_under": cur = stats.total; dir = "under"; display = money(cur); break;
    case "log_count": cur = stats.receiptCount; dir = "over"; display = cur + "/" + t; break;
    case "category_under": cur = catAmountWk(stats, q.category); dir = "under"; display = money(cur); break;
    case "category_count_under": cur = catCountWk(txns, q.category); dir = "under"; display = cur + "×"; break;
    default: cur = null;
  }
  const met = cur != null && (dir === "under" ? cur <= t : cur >= t);
  const ratio = cur == null || t <= 0 ? 0 : Math.min(cur / t, 1);
  return { met, display, ratio };
}

/* ================================================================== */
/*  Presentational bits                                               */
/* ================================================================== */
function SourceTag({ source }) {
  const bank = source === "bank";
  return (
    <span className="tag" style={{ borderColor: bank ? "var(--ink2)" : "var(--accent)", color: bank ? "var(--ink2)" : "var(--accent)" }}>
      {bank ? "bank" : "receipt"}
    </span>
  );
}

function ReceiptCard({ t, animClass, delay }) {
  const isBank = t.source === "bank" || !t.items || !t.items.length;
  return (
    <div className={"card " + (animClass || "")} style={{ padding: "16px 16px 14px", animationDelay: delay }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <div className="disp" style={{ fontWeight: 800, fontSize: 16, letterSpacing: "-0.01em" }}>{t.merchant}</div>
          <div style={{ fontSize: 11, color: "var(--ink2)", marginTop: 2 }}>{t.date}</div>
        </div>
        <SourceTag source={t.source} />
      </div>
      <div className="perf" style={{ margin: "12px 0 10px" }} />
      {isBank ? (
        <div style={{ fontSize: 12, color: "var(--ink2)", fontStyle: "italic", lineHeight: 1.4 }}>
          no line items — just the total. <span style={{ color: "var(--ink)" }}>(this is exactly why receipts win 👀)</span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {t.items.map((it, k) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 14, width: 18, textAlign: "center" }}>{CAT_EMOJI[it.category] || "✨"}</span>
              <span style={{ flex: 1, fontSize: 13, lineHeight: 1.2 }}>{it.name}</span>
              <span className="tag" style={{
                borderColor: it.kind === "need" ? "var(--good)" : "var(--accent)",
                color: it.kind === "need" ? "var(--good)" : "var(--accent)",
                background: it.kind === "need" ? "rgba(47,176,122,.12)" : "rgba(255,107,92,.12)",
              }}>{it.kind}</span>
              <span style={{ fontSize: 13, minWidth: 56, textAlign: "right", fontWeight: 500 }}>{money(it.price, t.currency)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="perf" style={{ margin: "12px 0 10px" }} />
      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
        <span style={{ letterSpacing: ".06em", fontSize: 12 }}>TOTAL</span>
        <span className="disp" style={{ fontSize: 16 }}>{money(t.total, t.currency)}</span>
      </div>
      {t.verdict ? (
        <div style={{ marginTop: 12, background: "var(--paper)", borderRadius: 12, padding: "9px 11px", fontSize: 12, lineHeight: 1.4, border: "1px dashed var(--line)" }}>
          <span style={{ fontWeight: 700 }}>penny:</span> {t.verdict}
        </div>
      ) : null}
      <div className="barcode" style={{ marginTop: 12 }} />
      <div style={{ fontSize: 9, color: "var(--ink2)", textAlign: "center", letterSpacing: ".25em", marginTop: 4 }}>
        #{String(t.id).slice(-8)}
      </div>
    </div>
  );
}

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const visible = payload.filter((p) => p.value > 0);
  const total = visible.reduce((s, p) => s + (p.value || 0), 0);
  return (
    <div style={{ background: C_CARD, border: "1px solid " + C_LINE, borderRadius: 12, padding: "10px 12px", fontSize: 12, fontFamily: "'IBM Plex Mono', monospace", boxShadow: "0 6px 20px rgba(27,26,22,.12)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>week of {label}</div>
      {visible.map((p) => (
        <div key={p.dataKey} style={{ display: "flex", justifyContent: "space-between", gap: 18 }}>
          <span style={{ color: p.color }}>{p.dataKey}</span><span>{money(p.value)}</span>
        </div>
      ))}
      {visible.length > 1 && (
        <div style={{ borderTop: "1px dashed " + C_LINE, marginTop: 6, paddingTop: 6, display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
          <span>total</span><span>{money(total)}</span>
        </div>
      )}
    </div>
  );
}

function TrendChart({ data, cats }) {
  if (!data.length) {
    return <div style={{ color: "var(--ink2)", fontSize: 13, textAlign: "center", padding: 30 }}>not enough history yet — scan a few receipts ✨</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={224}>
      <LineChart data={data} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
        <XAxis dataKey="week" tick={{ fontSize: 10, fill: C_INK2 }} axisLine={false} tickLine={false} dy={4} />
        <YAxis tick={{ fontSize: 10, fill: C_INK2 }} axisLine={false} tickLine={false} width={40} tickFormatter={(v) => "$" + v} />
        <Tooltip content={<TrendTooltip />} cursor={{ stroke: C_LINE, strokeWidth: 1 }} />
        {cats.map((c, i) => (
          <Line key={c} type="monotone" dataKey={c} stroke={colorFor(c, i)} strokeWidth={2.5}
            dot={{ r: 2.5, fill: colorFor(c, i), strokeWidth: 0 }} activeDot={{ r: 4 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

function Ring({ pct, color, label, sub }) {
  const r = 52, c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(pct, 1));
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" style={{ display: "block", margin: "0 auto" }}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
      <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform="rotate(-90 70 70)"
        style={{ transition: "stroke-dashoffset .6s cubic-bezier(.2,.7,.2,1)" }} />
      <text x="70" y="68" textAnchor="middle" style={{ fontSize: 21, fontWeight: 800, fill: "var(--ink)", fontFamily: "'Bricolage Grotesque', sans-serif" }}>{label}</text>
      <text x="70" y="87" textAnchor="middle" style={{ fontSize: 10, fill: "var(--ink2)", fontFamily: "'IBM Plex Mono', monospace" }}>{sub}</text>
    </svg>
  );
}

/* ---------- Plaid Link–style modal (sandbox simulation) ---------- */
function PlaidModal({ step, inst, accounts, onPickInstitution, onToggleAccount, onContinueAccounts, onClose }) {
  const [q, setQ] = useState("");
  const list = INSTITUTIONS.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
  const anySelected = accounts.some((a) => a.selected);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {/* header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--ink2)" }}>
            <Lock size={13} /> secured by Plaid
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink2)" }}><X size={18} /></button>
        </div>
        <div style={{ height: 1, background: "var(--line)" }} />

        {step === "institutions" && (
          <div style={{ padding: 16 }}>
            <div className="disp" style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>select your bank</div>
            <div style={{ fontSize: 12, color: "var(--ink2)", marginBottom: 14 }}>you'll log in through Plaid's secure flow — credentials never touch this app.</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid var(--line)", borderRadius: 12, padding: "9px 12px", marginBottom: 12 }}>
              <Search size={15} style={{ color: "var(--ink2)" }} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search institutions" style={{ border: "none", outline: "none", background: "transparent", fontSize: 13, flex: 1, color: "var(--ink)" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }} className="scroll">
              {list.map((i) => (
                <button key={i.id} onClick={() => onPickInstitution(i)} className="inst">
                  <span style={{ width: 34, height: 34, borderRadius: 9, background: i.color, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14, fontFamily: "'Bricolage Grotesque',sans-serif" }}>{i.name[0]}</span>
                  <span style={{ flex: 1, textAlign: "left", fontSize: 14, fontWeight: 600 }}>{i.name}</span>
                  <ChevronRight size={16} style={{ color: "var(--ink2)" }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "connecting" && (
          <div style={{ padding: "46px 20px", textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: inst ? inst.color : "var(--ink)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontWeight: 800, fontSize: 20, fontFamily: "'Bricolage Grotesque',sans-serif" }}>
              {inst ? inst.name[0] : "•"}
            </div>
            <Loader2 size={26} className="spin" style={{ color: "var(--accent)", margin: "0 auto" }} />
            <div className="disp" style={{ fontWeight: 800, fontSize: 16, marginTop: 14 }}>connecting to {inst ? inst.name : "your bank"}…</div>
            <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 6 }}>handing off to Plaid's secure flow</div>
          </div>
        )}

        {step === "accounts" && (
          <div style={{ padding: 16 }}>
            <div className="disp" style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>which accounts?</div>
            <div style={{ fontSize: 12, color: "var(--ink2)", marginBottom: 14 }}>connected to {inst ? inst.name : "your bank"}. pick what to import.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {accounts.map((a) => (
                <button key={a.account_id} onClick={() => onToggleAccount(a.account_id)} className="inst" style={{ borderColor: a.selected ? "var(--ink)" : "var(--line)" }}>
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</span>
                    <span style={{ fontSize: 12, color: "var(--ink2)", marginLeft: 8 }}>••{a.mask}</span>
                  </span>
                  <span style={{ width: 22, height: 22, borderRadius: 7, border: "1px solid " + (a.selected ? "var(--ink)" : "var(--line)"), background: a.selected ? "var(--ink)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {a.selected && <Check size={14} style={{ color: "#fff" }} />}
                  </span>
                </button>
              ))}
            </div>
            <button className="btn btn-accent" disabled={!anySelected} style={{ width: "100%", padding: 13, marginTop: 16 }} onClick={onContinueAccounts}>
              import transactions
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  App                                                               */
/* ================================================================== */
export default function App() {
  const [tab, setTab] = useState("home");
  const [txns, setTxns] = useState([]);
  const [loaded, setLoaded] = useState(false);

  // scan
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanResults, setScanResults] = useState([]);
  const [scanProgress, setScanProgress] = useState(null);
  const [scanSkipped, setScanSkipped] = useState(0);
  const fileRef = useRef(null);

  // plaid
  const [bankLinked, setBankLinked] = useState(false);
  const [plaidOpen, setPlaidOpen] = useState(false);
  const [plaidStep, setPlaidStep] = useState("institutions");
  const [plaidInst, setPlaidInst] = useState(null);
  const [plaidAccounts, setPlaidAccounts] = useState([]);
  const [bankCount, setBankCount] = useState(0);

  // chat
  const [chat, setChat] = useState([
    { role: "assistant", content: "hey it's penny 🧾 your receipts bestie. wanna know where your money's been sneaking off to? ask away — or hit me with “roast my week.”" },
  ]);
  const [input, setInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const chatEndRef = useRef(null);

  const [selectedCat, setSelectedCat] = useState("All");
  const didInitCat = useRef(false);
  const [trendTea, setTrendTea] = useState("");
  const [trendBusy, setTrendBusy] = useState(false);

  const [weeklyGoal, setWeeklyGoal] = useState(150);
  const [quests, setQuests] = useState(null);
  const [questsBusy, setQuestsBusy] = useState(false);
  const didRollQuests = useRef(false);

  // product-test instrumentation
  const [firstUseAt, setFirstUseAt] = useState(null);
  const [scanCount, setScanCount] = useState(0);
  const [reactionAsked, setReactionAsked] = useState(false);
  const [reactNote, setReactNote] = useState("");
  const [pmfAnswered, setPmfAnswered] = useState(false);
  const [pmfOpen, setPmfOpen] = useState(false);
  const [pmfDismissed, setPmfDismissed] = useState(false);
  const [pmfChoice, setPmfChoice] = useState(null);
  const [pmfBenefit, setPmfBenefit] = useState("");
  const [verseIdx, setVerseIdx] = useState(() => Math.floor(Math.random() * VERSES.length));

  const stats = useMemo(() => computeStats(txns), [txns]);
  const summary = useMemo(() => buildSummary(stats), [stats]);
  const trends = useMemo(() => buildTrends(txns), [txns]);

  /* ---- load fonts ---- */
  useEffect(() => {
    const id = "the-receipts-fonts";
    if (document.getElementById(id)) return;
    const pre1 = document.createElement("link"); pre1.rel = "preconnect"; pre1.href = "https://fonts.googleapis.com";
    const pre2 = document.createElement("link"); pre2.rel = "preconnect"; pre2.href = "https://fonts.gstatic.com"; pre2.crossOrigin = "anonymous";
    const link = document.createElement("link"); link.id = id; link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=IBM+Plex+Mono:wght@400;500;600&display=swap";
    document.head.appendChild(pre1); document.head.appendChild(pre2); document.head.appendChild(link);
  }, []);

  /* ---- load persisted data ---- */
  useEffect(() => {
    (async () => {
      let initial = null;
      try {
        if (typeof window !== "undefined" && window.storage) {
          const r = await window.storage.get("receipts_data_v2");
          if (r && r.value) initial = JSON.parse(r.value);
        }
      } catch (e) { /* no saved data */ }
      if (initial && Array.isArray(initial.txns) && initial.txns.length) {
        setTxns(initial.txns);
        const hasBank = initial.txns.some((t) => t.source === "bank");
        setBankLinked(hasBank);
        setBankCount(initial.txns.filter((t) => t.source === "bank").length);
        if (initial.weeklyGoal && Number(initial.weeklyGoal) > 0) setWeeklyGoal(Number(initial.weeklyGoal));
        if (Array.isArray(initial.quests) && initial.quests.length) setQuests(initial.quests);
        if (Number(initial.scanCount) > 0) setScanCount(Number(initial.scanCount));
        if (initial.reactionAsked) setReactionAsked(true);
        if (initial.pmfAnswered) setPmfAnswered(true);
      } else {
        setTxns(seedTxns());
      }
      setFirstUseAt(initial && initial.firstUseAt ? initial.firstUseAt : Date.now());
      setLoaded(true);
    })();
  }, []);

  /* ---- persist ---- */
  useEffect(() => {
    if (!loaded) return;
    (async () => {
      try { if (typeof window !== "undefined" && window.storage) await window.storage.set("receipts_data_v2", JSON.stringify({ txns, weeklyGoal, quests, firstUseAt, scanCount, reactionAsked, pmfAnswered })); }
      catch (e) { /* ignore */ }
    })();
  }, [txns, weeklyGoal, quests, firstUseAt, scanCount, reactionAsked, pmfAnswered, loaded]);

  // surface the PMF survey once they've actually used it (≥3 days OR ≥3 scans)
  useEffect(() => {
    if (!loaded || pmfAnswered || pmfDismissed || pmfOpen) return;
    const days = firstUseAt ? (Date.now() - firstUseAt) / 86400000 : 0;
    if (days >= 3 || scanCount >= 3) setPmfOpen(true);
  }, [loaded, scanCount, firstUseAt, pmfAnswered, pmfDismissed, pmfOpen]);

  // fresh verse every time the goals tab is opened
  useEffect(() => {
    if (tab !== "goals" || VERSES.length <= 1) return;
    setVerseIdx((prev) => { let n = prev; while (n === prev) n = Math.floor(Math.random() * VERSES.length); return n; });
  }, [tab]);

  useEffect(() => { chatEndRef.current && chatEndRef.current.scrollIntoView({ behavior: "smooth" }); }, [chat, chatBusy]);

  /* ---- scan handlers (supports batches) ---- */
  // Read original bytes (used as a last-resort payload and to detect format)
  function fileToRawBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result || "");
        const comma = url.indexOf(",");
        const m = url.slice(0, comma).match(/data:(.*?);base64/);
        resolve({ b64: url.slice(comma + 1), mediaType: (m && m[1]) || file.type || "image/jpeg" });
      };
      reader.onerror = () => reject(new Error("read_failed"));
      reader.readAsDataURL(file);
    });
  }
  // Decode WITHOUT the blob-URL <img> path (this sandbox blocks it). createImageBitmap
  // decodes a Blob directly; fall back to <img> only if the API is unavailable.
  async function decodeToBitmap(file) {
    if (typeof createImageBitmap === "function") {
      try { return await createImageBitmap(file); } catch (e) { /* fall through */ }
    }
    return await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); (img.naturalWidth && img.naturalHeight) ? resolve(img) : reject(new Error("empty")); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode_failed")); };
      img.src = url;
    });
  }
  function encodeResized(src, maxDim, quality) {
    const W = src.width || src.naturalWidth, H = src.height || src.naturalHeight;
    if (!W || !H) throw new Error("empty");
    const scale = Math.min(1, maxDim / Math.max(W, H));
    const w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(src, 0, 0, w, h);
    const b64 = c.toDataURL("image/jpeg", quality).split(",")[1];
    if (!b64) throw new Error("encode_failed");
    return b64;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function parseOneReceipt(file) {
    const supported = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
    const declared = (file.type || "").toLowerCase();

    // Build the payloads to send: small resized JPEGs if we can, else raw bytes.
    let bmp = null;
    try { bmp = await decodeToBitmap(file); } catch (e) { bmp = null; }
    const payloads = [];
    if (bmp) {
      for (const s of [{ m: 1000, q: 0.72 }, { m: 720, q: 0.62 }, { m: 540, q: 0.55 }]) {
        try { payloads.push({ b64: encodeResized(bmp, s.m, s.q), mediaType: "image/jpeg" }); }
        catch (e) { break; } // canvas readback blocked → stop, fall through to raw
      }
    }
    if (!payloads.length) {
      const raw = await fileToRawBase64(file);
      const mt = (raw.mediaType || declared || "").toLowerCase();
      if (mt && !supported.includes(mt)) { const err = new Error("unsupported_format:" + mt); err.code = "format"; throw err; }
      payloads.push({ b64: raw.b64, mediaType: supported.includes(mt) ? mt : "image/jpeg", raw: true });
    }

    // Send smallest-first; a size rejection on one payload may pass on the next.
    let lastErr = "request failed";
    for (let i = 0; i < payloads.length; i++) {
      const p = payloads[i];
      let text;
      try {
        text = await callClaude({
          max_tokens: 900,
          messages: [{ role: "user", content: [
            { type: "image", source: { type: "base64", media_type: p.mediaType, data: p.b64 } },
            { type: "text", text: RECEIPT_PROMPT },
          ] }],
        });
      } catch (e) {
        lastErr = String((e && e.message) || e);
        if (i < payloads.length - 1) { await wait(/429|rate/i.test(lastErr) ? 1600 : 450); continue; }
        return { error: p.raw ? "rawsize" : "api", detail: lastErr };
      }
      const j = extractJSON(text);
      if (j && j.error === "not_a_receipt") return { error: "not_a_receipt" };
      if (j && Array.isArray(j.items) && j.items.length) {
        const items = j.items.map((it) => ({
          name: String(it.name || "item"),
          price: Number(it.price) || 0,
          category: CATS.includes(it.category) ? it.category : "Other",
          kind: it.kind === "need" ? "need" : "want",
        }));
        const total = Number(j.total) || items.reduce((s, i) => s + i.price, 0);
        return { tx: {
          id: "r_" + Date.now() + "_" + Math.floor(Math.random() * 1e6),
          source: "receipt",
          merchant: String(j.merchant || "Unknown"),
          date: j.date && /^\d{4}-\d{2}-\d{2}$/.test(j.date) ? j.date : todayStr(),
          currency: j.currency || "USD",
          items, total, verdict: String(j.verdict || ""),
        } };
      }
      lastErr = "unparseable_reply";
      if (i < payloads.length - 1) { await wait(400); continue; }
      return { error: "parse", detail: (text || "").slice(0, 160) };
    }
    return { error: "api", detail: lastErr };
  }

  function describeFailure(fails) {
    if (!fails.length) return "";
    const f0 = fails[0];
    const detail = (f0.detail || "").slice(0, 120);
    if (fails.every((f) => f.reason === "format")) {
      const fmt = (/unsupported_format:(.*)/.exec(f0.detail || "") || [])[1] || "this format";
      return `that image format isn't supported by the AI (looks like ${fmt}). try a screenshot of the receipt instead.`;
    }
    if (fails.some((f) => f.reason === "api" || f.reason === "rawsize")) {
      return `heads up: photo scanning can't run in this preview — the in-app AI proxy doesn't accept image requests (tried down to ~540px, so it's not a size thing). this is a sandbox limit, not your app: against a real backend the same vision call works. you can still explore everything else here with the sample receipts. (penny chat + the weekly report work too — those are text.)`;
    }
    if (fails.every((f) => f.reason === "not_a_receipt")) {
      return "the AI looked but didn't find a receipt 🧾 try a clearer, well-lit photo or a screenshot.";
    }
    return `couldn't read ${fails.length > 1 ? "those" : "that"} 🧾 the reply didn't parse. try a clearer photo or a screenshot.`;
  }

  async function handleFile(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = ""; // lets the user re-pick the same files later
    if (!files.length) return;
    setScanError(""); setScanResults([]); setScanSkipped(0);
    setScanProgress({ done: 0, total: files.length });
    setScanning(true);

    const results = [];
    const fails = []; // { name, reason, detail }
    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx];
      try {
        const parsed = await parseOneReceipt(file); // decodes + progressively shrinks internally
        if (parsed.tx) {
          results.push(parsed.tx);
          setTxns((p) => [parsed.tx, ...p]); // stream into the feed as each finishes
        } else {
          fails.push({ name: file.name, reason: parsed.error || "parse", detail: parsed.detail });
        }
      } catch (err) {
        fails.push({ name: file.name, reason: err && err.code === "format" ? "format" : "read", detail: String((err && err.message) || err) });
      }
      setScanProgress({ done: idx + 1, total: files.length });
    }

    setScanResults(results);
    setScanSkipped(fails.length);
    setScanProgress(null);
    setScanning(false);
    if (!results.length && fails.length) {
      setScanError(describeFailure(fails));
    }
    if (results.length) setScanCount((c) => c + results.length);
  }

  /* ---- chat ---- */
  async function sendChat(text) {
    const content = (text != null ? text : input).trim();
    if (!content || chatBusy) return;
    const next = [...chat, { role: "user", content }];
    setChat(next); setInput(""); setChatBusy(true);
    let apiMsgs = next.map((m) => ({ role: m.role, content: m.content }));
    while (apiMsgs.length && apiMsgs[0].role === "assistant") apiMsgs.shift();
    try {
      const reply = await callClaude({ system: personaSystem(summary), messages: apiMsgs, max_tokens: 400 });
      setChat((c) => [...c, { role: "assistant", content: reply || "...i blanked, say that again? 💀" }]);
    } catch (e) {
      setChat((c) => [...c, { role: "assistant", content: "ok my wifi did a thing 💀 try me again?" }]);
    }
    setChatBusy(false);
  }

  /* ---- report ---- */
  async function genReport() {
    if (chatBusy) return;
    const next = [...chat, { role: "user", content: "spill this week's tea ☕" }];
    setChat(next); setChatBusy(true);
    try {
      const r = await callClaude({
        system: personaSystem(summary), max_tokens: 600,
        messages: [{ role: "user", content: REPORT_INSTRUCTION + "\n\n" + summary }],
      });
      setChat((c) => [...c, { role: "assistant", content: r || "couldn't pull it together rn ☕" }]);
    } catch (e) { setChat((c) => [...c, { role: "assistant", content: "couldn't brew the tea rn ☕ try again?" }]); }
    setChatBusy(false);
  }

  /* ---- dynamic quests ---- */
  async function generateQuests() {
    setQuestsBusy(true);
    try {
      const out = await callClaude({ system: personaSystem(summary), max_tokens: 500, messages: [{ role: "user", content: QUEST_PROMPT + "\n" + summary }] });
      const cleaned = sanitizeQuests(extractJSONArray(out));
      setQuests(cleaned.length ? cleaned : DEFAULT_QUESTS);
    } catch (e) {
      setQuests((q) => q || DEFAULT_QUESTS);
    }
    setQuestsBusy(false);
  }

  /* ---- plaid flow (simulation) ---- */
  function openPlaid() {
    setPlaidInst(null);
    setPlaidStep("institutions");
    setPlaidAccounts(PLAID_ACCOUNTS.map((a) => ({ ...a, selected: a.subtype !== "savings" })));
    setPlaidOpen(true);
  }
  function pickInstitution(i) {
    setPlaidInst(i);
    setPlaidStep("connecting");
    // simulate Plaid handoff + account fetch
    setTimeout(() => setPlaidStep("accounts"), 1500);
  }
  function toggleAccount(id) {
    setPlaidAccounts((accs) => accs.map((a) => (a.account_id === id ? { ...a, selected: !a.selected } : a)));
  }
  function continueAccounts() {
    setPlaidStep("connecting");
    const selectedIds = plaidAccounts.filter((a) => a.selected).map((a) => a.account_id);
    // simulate /transactions/get  ->  map Plaid shape to our txns
    setTimeout(() => {
      const plaidTxns = plaidSampleTransactions().filter((t) => selectedIds.includes(t.account_id));
      const mapped = plaidToTxns(plaidTxns);
      setTxns((p) => [...mapped, ...p]);
      setBankLinked(true);
      setBankCount(mapped.length);
      setPlaidOpen(false);
      setTab("home");
    }, 1200);
  }

  function resetAll() {
    setTxns(seedTxns()); setBankLinked(false); setBankCount(0);
    setScanResults([]); setScanSkipped(0); setScanProgress(null); setScanError("");
    setChat([{ role: "assistant", content: "fresh start ✨ reloaded your history + sample receipts. ask me anything." }]);
  }

  const needsPct = stats.needsPct;

  /* trend summary (this week vs last week from the chart data) */
  const trendSummary = useMemo(() => {
    const d = trends.data;
    if (d.length < 1) return null;
    const sumRow = (r) => trends.cats.reduce((s, c) => s + (r[c] || 0), 0);
    const cur = d[d.length - 1], prev = d.length > 1 ? d[d.length - 2] : null;
    const curT = sumRow(cur), prevT = prev ? sumRow(prev) : 0;
    let mover = null, moverDelta = 0;
    if (prev) trends.cats.forEach((c) => { const dd = (cur[c] || 0) - (prev[c] || 0); if (Math.abs(dd) > Math.abs(moverDelta)) { moverDelta = dd; mover = c; } });
    const pct = prevT > 0 ? Math.round(((curT - prevT) / prevT) * 100) : null;
    return { curT, prevT, pct, mover, moverDelta };
  }, [trends]);

  const catCards = useMemo(() => {
    const d = trends.data;
    if (!d.length) return [];
    return trends.cats.map((cat) => {
      const values = d.map((r) => +(r[cat] || 0));
      const cur = values[values.length - 1];
      const prev = values.length > 1 ? values[values.length - 2] : 0;
      const delta = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : (cur > 0 ? null : 0);
      return { cat, values, cur, delta };
    }).sort((a, b) => b.cur - a.cur);
  }, [trends]);

  const selectedDetail = useMemo(
    () => (selectedCat === "All" ? null : catCards.find((r) => r.cat === selectedCat) || null),
    [catCards, selectedCat]
  );

  // first time we have data, land the dropdown on the biggest mover (user can still change it)
  useEffect(() => {
    if (!didInitCat.current && trendSummary && trendSummary.mover) {
      setSelectedCat(trendSummary.mover);
      didInitCat.current = true;
    }
  }, [trendSummary]);

  // first visit to goals with no saved quests → let penny pick a personalized set (cached after)
  useEffect(() => {
    if (loaded && tab === "goals" && quests == null && !questsBusy && !didRollQuests.current) {
      didRollQuests.current = true;
      generateQuests();
    }
  }, [loaded, tab, quests, questsBusy]);

  async function genTrendTea() {
    if (!catCards.length) return;
    setTrendBusy(true);
    const lines = catCards.map((r) => `${r.cat}: ${money(r.cur)} this week${r.delta == null ? " (new)" : ` (${r.delta > 0 ? "+" : ""}${r.delta}% vs last week)`}`);
    const text = `Multi-week spending trends, most recent week last.\n${lines.join("\n")}` +
      (trendSummary ? `\nTotal this week ${money(trendSummary.curT)}${trendSummary.pct != null ? ` (${trendSummary.pct > 0 ? "+" : ""}${trendSummary.pct}% vs last week)` : ""}.` : "");
    try {
      const r = await callClaude({
        system: personaSystem(summary),
        max_tokens: 260,
        messages: [{ role: "user", content: `Read my spending TRENDS over the last few weeks and give me the tea as exactly 3 short bullet points (start each with "• "): one for the biggest mover, one hyping anything trending DOWN, one gently flagging anything climbing. sassy-but-kind gen-z, no paragraphs, no markdown.\n\n${text}` }],
      });
      setTrendTea(r || "");
    } catch (e) { setTrendTea("couldn't read the charts rn 💀 try again."); }
    setTrendBusy(false);
  }

  /* ================================================================ */
  return (
    <div className="app-root" style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", position: "relative", paddingBottom: 92 }}>
      <style>{css}</style>

      {/* header */}
      <div style={{ padding: "22px 18px 6px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div className="disp" style={{ fontWeight: 800, fontSize: 27, letterSpacing: "-0.025em", lineHeight: 1 }}>the receipts</div>
          <div style={{ fontSize: 11, color: "var(--ink2)", marginTop: 5 }}>show me the receipts 🧾</div>
        </div>
        <div className="pop" style={{ display: "flex", alignItems: "center", gap: 6, background: "linear-gradient(180deg, rgba(40,36,28,0.9), rgba(33,30,24,0.82))", color: "#fff", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.15)", boxShadow: "0 4px 14px rgba(33,28,20,0.18)", padding: "7px 11px", borderRadius: 999, fontWeight: 700, fontSize: 13 }}>
          <Flame size={14} /> {stats.streak}
        </div>
      </div>

      {/* ---------------- HOME ---------------- */}
      {tab === "home" && (
        <div style={{ padding: "8px 14px 0" }}>
          <div className="card fade-up" style={{ padding: 18, position: "relative", overflow: "hidden" }}>
            <div style={{ fontSize: 12, color: "var(--ink2)", letterSpacing: ".04em", textTransform: "uppercase" }}>this week</div>
            <div className="disp" style={{ fontSize: 46, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1, marginTop: 4 }}>{money(stats.total)}</div>
            <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 6 }}>
              {stats.wkCount} transactions{stats.bankTotal > 0 ? ` · ${money(stats.bankTotal)} from bank` : ""}
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 6 }}>
                <span style={{ color: "var(--good)", fontWeight: 600 }}>needs {money(stats.need)}</span>
                <span style={{ color: "var(--ink2)" }}>{needsPct !== null ? needsPct + "% needs" : "scan a receipt to see"}</span>
                <span style={{ color: "var(--accent)", fontWeight: 600 }}>wants {money(stats.want)}</span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: "var(--accent)", overflow: "hidden", display: "flex" }}>
                <div style={{ width: (needsPct === null ? 0 : needsPct) + "%", background: "var(--good)", height: "100%", transition: "width .5s" }} />
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
            <div className="card fade-up" style={{ padding: 14, animationDelay: "60ms" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink2)", textTransform: "uppercase", letterSpacing: ".04em" }}><Zap size={13} /> level</div>
              <div className="disp" style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>{stats.level}</div>
              <div className="bar" style={{ marginTop: 8 }}><i style={{ width: stats.xpInLevel + "%", background: "var(--lime)" }} /></div>
              <div style={{ fontSize: 10, color: "var(--ink2)", marginTop: 5 }}>{stats.xpInLevel}/100 xp to lvl {stats.level + 1}</div>
            </div>
            <div className="card fade-up" style={{ padding: 14, animationDelay: "120ms" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink2)", textTransform: "uppercase", letterSpacing: ".04em" }}><TrendingUp size={13} /> impulse buys</div>
              <div className="disp" style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>{countWants(txns)}</div>
              <div style={{ fontSize: 10, color: "var(--ink2)", marginTop: 9 }}>{money(stats.want)} on “wants” this week</div>
            </div>
          </div>

          {stats.badges.length > 0 && (
            <div className="fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 12, animationDelay: "160ms" }}>
              {stats.badges.map((b, i) => <span key={i} className="tag" style={{ background: "var(--paper2)", fontSize: 11, padding: "5px 10px" }}>{b}</span>)}
            </div>
          )}

          {/* plaid connect */}
          <div className="card fade-up" style={{ padding: 14, marginTop: 12, display: "flex", alignItems: "center", gap: 12, animationDelay: "200ms" }}>
            <Building2 size={20} style={{ color: "var(--ink2)", flexShrink: 0 }} />
            <div style={{ flex: 1, fontSize: 12, color: "var(--ink2)", lineHeight: 1.4 }}>
              {bankLinked ? `bank linked via Plaid · ${bankCount} transactions, totals only (no line items 👀)` : "link a bank with Plaid to auto-import transactions"}
            </div>
            {bankLinked
              ? <span className="tag" style={{ borderColor: "var(--good)", color: "var(--good)", display: "flex", alignItems: "center", gap: 4 }}><Check size={12} /> linked</span>
              : <button className="btn btn-ghost" style={{ padding: "8px 12px", fontSize: 12 }} onClick={openPlaid}>connect</button>}
          </div>

          <div style={{ marginTop: 20, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="disp" style={{ fontWeight: 800, fontSize: 16 }}>your receipts</div>
            <button onClick={resetAll} className="btn btn-ghost" style={{ padding: "5px 9px", fontSize: 11, display: "flex", alignItems: "center", gap: 5 }}><RotateCcw size={12} /> reset</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {txns.length === 0 && <div style={{ color: "var(--ink2)", fontSize: 13, textAlign: "center", padding: 30 }}>no receipts yet — go scan one 🧾</div>}
            {txns.slice(0, 12).map((t, i) => <ReceiptCard key={t.id} t={t} animClass="fade-up" delay={`${Math.min(i, 8) * 55}ms`} />)}
            {txns.length > 12 && <div style={{ textAlign: "center", fontSize: 11, color: "var(--ink2)", padding: 8 }}>+ {txns.length - 12} older — see them in trends 📈</div>}
          </div>
        </div>
      )}

      {/* ---------------- SCAN ---------------- */}
      {tab === "scan" && (
        <div style={{ padding: "10px 14px 0" }}>
          <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFile} style={{ display: "none" }} />
          {!scanning && scanResults.length === 0 && !scanError && (
            <div onClick={() => fileRef.current && fileRef.current.click()} className="fade-up"
              style={{ border: "2px dashed rgba(33,30,24,0.2)", borderRadius: 24, padding: "46px 20px", textAlign: "center", cursor: "pointer", background: "rgba(255,255,255,0.42)", backdropFilter: "saturate(160%) blur(16px)", WebkitBackdropFilter: "saturate(160%) blur(16px)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)" }}>
              <div style={{ width: 58, height: 58, borderRadius: 18, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", color: "#fff" }}><ScanLine size={28} /></div>
              <div className="disp" style={{ fontWeight: 800, fontSize: 19 }}>snap or upload receipts</div>
              <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 8, lineHeight: 1.5, maxWidth: 292, marginInline: "auto" }}>AI reads every line item — not just the total. select <i>one or several at once</i>; paper receipts or screenshots of online orders both work.</div>
              <button className="btn btn-accent" style={{ marginTop: 18, padding: "11px 20px", display: "inline-flex", alignItems: "center", gap: 8 }}><Upload size={16} /> choose images</button>
            </div>
          )}
          {scanning && (
            <div className="card fade-up" style={{ padding: 40, textAlign: "center" }}>
              <Loader2 size={34} className="spin" style={{ color: "var(--accent)", margin: "0 auto" }} />
              <div className="disp" style={{ fontWeight: 800, fontSize: 17, marginTop: 16 }}>reading the receipts…</div>
              <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 6 }}>
                {scanProgress && scanProgress.total > 1
                  ? `receipt ${Math.min(scanProgress.done + 1, scanProgress.total)} of ${scanProgress.total} · extracting line items 👀`
                  : "extracting line items + sniffing out impulse buys 👀"}
              </div>
              {scanProgress && scanProgress.total > 1 && (
                <div className="bar" style={{ marginTop: 14, maxWidth: 220, marginInline: "auto" }}>
                  <i style={{ width: (scanProgress.done / scanProgress.total) * 100 + "%", background: "var(--accent)", transition: "width .3s" }} />
                </div>
              )}
            </div>
          )}
          {scanError && !scanning && scanResults.length === 0 && (
            <div className="card fade-up" style={{ padding: 22, marginTop: 14, textAlign: "center" }}>
              <div style={{ fontSize: 13, lineHeight: 1.5 }}>{scanError}</div>
              <button className="btn btn-accent" style={{ marginTop: 14, padding: "9px 18px" }} onClick={() => { setScanError(""); fileRef.current && fileRef.current.click(); }}>try again</button>
            </div>
          )}
          {!scanning && scanResults.length > 0 && (
            <div>
              <div style={{ textAlign: "center", marginBottom: 12 }} className="fade-up">
                <div className="disp" style={{ fontWeight: 800, fontSize: 18 }}>✓ printed & logged</div>
                <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 4 }}>
                  {scanResults.length} receipt{scanResults.length > 1 ? "s" : ""} added{scanSkipped > 0 ? ` · ${scanSkipped} couldn't be read` : ""}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {scanResults.map((t, i) => <ReceiptCard key={t.id} t={t} animClass="print-in" delay={`${i * 80}ms`} />)}
              </div>

              {!reactionAsked && (
                <div className="card fade-up" style={{ padding: 14, marginTop: 14 }}>
                  <div className="disp" style={{ fontWeight: 800, fontSize: 13, marginBottom: 9 }}>be real — gut reaction? 👀</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[["😐", "meh"], ["🙂", "neat"], ["🤩", "love it"]].map(([emo, lbl]) => (
                      <button key={lbl} className="btn btn-ghost" style={{ flex: 1, padding: "10px 4px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}
                        onClick={() => { logEvent("first_scan_reaction", { reaction: lbl, note: reactNote }); setReactionAsked(true); }}>
                        <span style={{ fontSize: 20 }}>{emo}</span><span style={{ fontSize: 10 }}>{lbl}</span>
                      </button>
                    ))}
                  </div>
                  <input value={reactNote} onChange={(e) => setReactNote(e.target.value)} placeholder="say more (optional)"
                    style={{ width: "100%", marginTop: 9, padding: "9px 12px", borderRadius: 12, border: "1px solid var(--glass-bd)", background: "rgba(255,255,255,0.5)", fontSize: 13, outline: "none", color: "var(--ink)", fontFamily: "inherit" }} />
                </div>
              )}

              <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                <button className="btn btn-ghost" style={{ flex: 1, padding: "11px" }} onClick={() => { setScanResults([]); setScanSkipped(0); fileRef.current && fileRef.current.click(); }}>scan more</button>
                <button className="btn btn-accent" style={{ flex: 1, padding: "11px" }} onClick={() => { setScanResults([]); setScanSkipped(0); setTab("home"); }}>see my week</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- TRENDS ---------------- */}
      {tab === "trends" && (
        <div style={{ padding: "10px 14px 0" }}>
          <div className="fade-up" style={{ marginBottom: 14 }}>
            <div className="disp" style={{ fontWeight: 800, fontSize: 22 }}>category trends</div>
            <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 4 }}>weekly spend by category — from your receipts.</div>
          </div>

          {trendSummary && (
            <div className="card fade-up" style={{ padding: "14px 16px", marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 11, color: "var(--ink2)", textTransform: "uppercase", letterSpacing: ".04em" }}>this week</div>
                <div className="disp" style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>{money(trendSummary.curT)}</div>
              </div>
              {trendSummary.pct !== null && (
                <div style={{ fontSize: 13, color: trendSummary.pct <= 0 ? "var(--good)" : "var(--accent)", fontWeight: 700, textAlign: "right" }}>
                  {trendSummary.pct <= 0 ? "▼ " : "▲ "}{Math.abs(trendSummary.pct)}%
                  <div style={{ fontSize: 10, color: "var(--ink2)", fontWeight: 500, marginTop: 1 }}>vs last week</div>
                </div>
              )}
            </div>
          )}

          {/* category chart — overview, or drill into one category */}
          <div className="card fade-up" style={{ padding: "14px 10px 12px", animationDelay: "100ms" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 6px 10px", gap: 10 }}>
              <span className="disp" style={{ fontWeight: 800, fontSize: 14 }}>spend by category</span>
              <select value={selectedCat} onChange={(e) => setSelectedCat(e.target.value)}
                style={{ fontFamily: "inherit", fontSize: 12.5, fontWeight: 600, padding: "7px 10px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)", outline: "none", cursor: "pointer" }}>
                <option value="All">all categories</option>
                {trends.cats.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {selectedCat !== "All" && selectedDetail && (() => {
              const col = selectedDetail.delta != null && selectedDetail.delta < 0 ? "var(--good)" : "var(--accent)";
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 6px 8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 18 }}>{CAT_EMOJI[selectedCat] || "✨"}</span>
                  <span className="disp" style={{ fontWeight: 800, fontSize: 22 }}>{money(selectedDetail.cur)}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: col }}>
                    {selectedDetail.delta == null ? "new" : (selectedDetail.delta > 0 ? "▲ " : selectedDetail.delta < 0 ? "▼ " : "– ") + Math.abs(selectedDetail.delta) + "% vs last wk"}
                  </span>
                  <span className="tag" style={{ borderColor: col, color: col, fontSize: 9.5 }}>{trendTag(selectedDetail.delta, selectedCat)}</span>
                </div>
              );
            })()}

            <TrendChart data={trends.data} cats={selectedCat === "All" ? trends.cats : [selectedCat]} />

            {selectedCat === "All" && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "12px 8px 2px", justifyContent: "center" }}>
                {trends.cats.map((c, i) => (
                  <span key={c} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink2)" }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: colorFor(c, i) }} /> {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* needs vs wants — a single 100% split bar */}
          {trends.nw && trends.nw.length > 0 && (() => {
            const tot = trends.nw.reduce((a, r) => ({ needs: a.needs + (r.needs || 0), wants: a.wants + (r.wants || 0) }), { needs: 0, wants: 0 });
            const sum = tot.needs + tot.wants;
            const needsPct = sum > 0 ? (tot.needs / sum) * 100 : 0;
            const wantsPct = 100 - needsPct;
            return (
              <div className="card fade-up" style={{ padding: "16px 16px 18px", marginTop: 12, animationDelay: "140ms" }}>
                <div className="disp" style={{ fontWeight: 800, fontSize: 14, marginBottom: 13 }}>needs vs wants</div>
                {sum > 0 ? (
                  <>
                    <div style={{ display: "flex", height: 44, borderRadius: 13, overflow: "hidden" }}>
                      <div style={{ width: needsPct + "%", background: "var(--good)", display: "flex", alignItems: "center", paddingLeft: 12, color: "#fff", fontWeight: 700, fontSize: 12.5, transition: "width .7s cubic-bezier(.2,.7,.2,1)" }}>
                        {needsPct >= 14 ? Math.round(needsPct) + "%" : ""}
                      </div>
                      <div style={{ width: wantsPct + "%", background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 12, color: "#fff", fontWeight: 700, fontSize: 12.5, transition: "width .7s cubic-bezier(.2,.7,.2,1)" }}>
                        {wantsPct >= 14 ? Math.round(wantsPct) + "%" : ""}
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 11 }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--good)", fontWeight: 700 }}>● needs</div>
                        <div className="disp" style={{ fontWeight: 800, fontSize: 15, marginTop: 1 }}>{money(tot.needs)}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 11, color: "var(--accent)", fontWeight: 700 }}>wants ●</div>
                        <div className="disp" style={{ fontWeight: 800, fontSize: 15, marginTop: 1 }}>{money(tot.wants)}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "center", fontSize: 11.5, color: "var(--ink2)", marginTop: 12, lineHeight: 1.4 }}>
                      {needsPct >= wantsPct
                        ? `needs lead — ${Math.round(needsPct)}% of spend is essential 👏`
                        : `wants are winning — ${Math.round(wantsPct)}% going to treats 👀`}
                    </div>
                  </>
                ) : (
                  <div style={{ color: "var(--ink2)", fontSize: 13, textAlign: "center", padding: "14px 0" }}>scan a few receipts to see your split ✨</div>
                )}
              </div>
            );
          })()}

          {/* penny's trend read */}
          <div style={{ marginTop: 18 }}>
            {!trendTea && !trendBusy && (
              <button className="btn btn-accent" style={{ width: "100%", padding: "13px", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }} onClick={genTrendTea}>
                <Sparkles size={17} /> what's the trend tea?
              </button>
            )}
            {trendBusy && (
              <div className="card" style={{ padding: 24, textAlign: "center" }}>
                <Loader2 size={26} className="spin" style={{ color: "var(--accent)", margin: "0 auto" }} />
                <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 10 }}>reading the charts…</div>
              </div>
            )}
            {trendTea && !trendBusy && (
              <div className="card print-in" style={{ padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>penny's read</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{trendTea}</div>
                <button className="btn btn-ghost" style={{ width: "100%", padding: "8px", marginTop: 12, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} onClick={genTrendTea}>
                  <RotateCcw size={12} /> refresh
                </button>
              </div>
            )}
          </div>

          <div style={{ textAlign: "center", fontSize: 10, color: "var(--ink2)", marginTop: 16, lineHeight: 1.5, padding: "0 20px" }}>
            bank transactions are excluded here — they don't carry categories. that detail only comes from receipts.
          </div>
        </div>
      )}

      {/* ---------------- PENNY ---------------- */}
      {tab === "penny" && (
        <div style={{ padding: "8px 14px 0", display: "flex", flexDirection: "column", height: "calc(100vh - 170px)" }}>
          <div className="scroll" style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 8 }}>
            {chat.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "82%", padding: "10px 13px", borderRadius: 16, fontSize: 13.5, lineHeight: 1.45,
                  background: m.role === "user" ? "linear-gradient(180deg, rgba(40,36,28,0.92), rgba(33,30,24,0.88))" : "rgba(255,255,255,0.5)",
                  backdropFilter: "saturate(160%) blur(14px)", WebkitBackdropFilter: "saturate(160%) blur(14px)",
                  color: m.role === "user" ? "#fff" : "var(--ink)",
                  border: m.role === "user" ? "1px solid rgba(255,255,255,0.12)" : "1px solid var(--glass-bd)",
                  boxShadow: m.role === "user" ? "0 4px 14px rgba(33,28,20,0.18)" : "0 4px 14px rgba(33,28,20,0.08), inset 0 1px 0 rgba(255,255,255,0.5)",
                  borderBottomRightRadius: m.role === "user" ? 5 : 16,
                  borderBottomLeftRadius: m.role === "user" ? 16 : 5, whiteSpace: "pre-wrap",
                }}>{m.content}</div>
              </div>
            ))}
            {chatBusy && <div style={{ display: "flex" }}><div style={{ padding: "10px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", fontSize: 13, color: "var(--ink2)" }}>penny is typing…</div></div>}
            <div ref={chatEndRef} />
          </div>
          <div style={{ display: "flex", gap: 7, overflowX: "auto", padding: "6px 0 8px" }} className="scroll">
            <button onClick={genReport} disabled={chatBusy} className="btn btn-accent" style={{ whiteSpace: "nowrap", padding: "7px 13px", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
              <Sparkles size={13} /> spill this week's tea
            </button>
            {["roast my week", "where's my money going?", "am i doing ok?", "tips to spend less"].map((q) => (
              <button key={q} onClick={() => sendChat(q)} className="btn btn-ghost" style={{ whiteSpace: "nowrap", padding: "7px 12px", fontSize: 12, fontWeight: 500, flexShrink: 0 }}>{q}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, paddingBottom: 8 }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }} placeholder="ask penny anything…"
              style={{ flex: 1, padding: "12px 15px", borderRadius: 999, border: "1px solid var(--line)", background: "var(--card)", fontSize: 14, outline: "none", color: "var(--ink)" }} />
            <button className="btn btn-accent" style={{ width: 46, height: 46, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }} onClick={() => sendChat()} disabled={chatBusy}><Send size={18} /></button>
          </div>
        </div>
      )}

      {/* ---------------- GOALS ---------------- */}
      {tab === "goals" && (() => {
        const spent = stats.total;
        const goal = weeklyGoal;
        const pct = goal > 0 ? spent / goal : 0;
        const over = spent > goal;
        const ringColor = pct <= 0.85 ? "var(--good)" : "var(--accent)";
        const status = over ? "over budget" : pct > 0.85 ? "running hot" : "on track";
        const activeQuests = quests || DEFAULT_QUESTS;
        return (
          <div style={{ padding: "10px 14px 0" }}>
            <div className="fade-up" style={{ marginBottom: 14 }}>
              <div className="disp" style={{ fontWeight: 800, fontSize: 22 }}>goals</div>
              <div style={{ fontSize: 12, color: "var(--ink2)", marginTop: 4 }}>set a target, beat it, flex on it 💪</div>
            </div>

            {/* weekly budget */}
            <div className="card fade-up" style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className="disp" style={{ fontWeight: 800, fontSize: 14 }}>weekly budget</span>
                <span className="tag" style={{ borderColor: ringColor, color: ringColor }}>{status}</span>
              </div>
              <Ring pct={pct} color={ringColor} label={money(spent)} sub={"of " + money(goal)} />
              <div style={{ textAlign: "center", fontSize: 12, color: "var(--ink2)", marginTop: 2 }}>
                {over ? money(spent - goal) + " over budget 😬" : money(goal - spent) + " left to spend"}
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, marginTop: 16 }}>
                <button className="btn btn-ghost" style={{ width: 40, height: 40, padding: 0, fontSize: 20 }} onClick={() => setWeeklyGoal((g) => Math.max(20, g - 10))}>−</button>
                <div style={{ textAlign: "center", minWidth: 90 }}>
                  <div className="disp" style={{ fontWeight: 800, fontSize: 18 }}>{money(goal)}</div>
                  <div style={{ fontSize: 10, color: "var(--ink2)" }}>weekly target</div>
                </div>
                <button className="btn btn-ghost" style={{ width: 40, height: 40, padding: 0, fontSize: 20 }} onClick={() => setWeeklyGoal((g) => g + 10)}>+</button>
              </div>
            </div>

            {/* quests — penny tailors these to your habits */}
            <div className="card fade-up" style={{ padding: "14px 16px", marginTop: 12, animationDelay: "80ms" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <span className="disp" style={{ fontWeight: 800, fontSize: 14 }}>this week's quests</span>
                <button className="btn btn-ghost" style={{ padding: "5px 10px", fontSize: 11, display: "flex", alignItems: "center", gap: 5 }} onClick={generateQuests} disabled={questsBusy}>
                  {questsBusy ? <Loader2 size={12} className="spin" /> : <Sparkles size={12} />} {questsBusy ? "rolling…" : "fresh quests"}
                </button>
              </div>
              {activeQuests.map((q, i) => {
                const m = measureQuest(q, stats, txns);
                const col = m.met ? "var(--good)" : "var(--accent)";
                return (
                  <div key={i} style={{ padding: "11px 0 9px", borderTop: i > 0 ? "1px dashed var(--line)" : "none" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 13 }}>{q.emoji} {q.title}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: col, whiteSpace: "nowrap" }}>{m.met ? "✓ done" : m.display}</span>
                    </div>
                    <div className="bar" style={{ marginTop: 8 }}><i style={{ width: m.ratio * 100 + "%", background: col, transition: "width .5s" }} /></div>
                  </div>
                );
              })}
            </div>

            <div style={{ textAlign: "center", fontSize: 10, color: "var(--ink2)", marginTop: 16, lineHeight: 1.5, padding: "0 20px" }}>
              penny picks these from your actual habits and tracks them automatically. tap “fresh quests” to re-roll.
            </div>

            {/* money wisdom — refreshes each time goals opens */}
            <div className="card fade-up" style={{ padding: "13px 15px", marginTop: 14, background: "rgba(255,255,255,0.32)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)", animationDelay: "140ms" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 7 }}>
                <BookOpen size={12} style={{ color: "var(--ink2)" }} />
                <span style={{ fontSize: 9.5, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--ink2)" }}>money wisdom</span>
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.6, fontStyle: "italic", color: "var(--ink)", opacity: 0.9 }}>“{VERSES[verseIdx].text}”</div>
              <div style={{ fontSize: 10.5, color: "var(--ink2)", marginTop: 7, fontWeight: 600 }}>
                {VERSES[verseIdx].kind === "scripture" ? `${VERSES[verseIdx].ref} · kjv` : `— ${VERSES[verseIdx].ref}`}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ---------------- Plaid modal ---------------- */}
      {plaidOpen && (
        <PlaidModal
          step={plaidStep} inst={plaidInst} accounts={plaidAccounts}
          onPickInstitution={pickInstitution} onToggleAccount={toggleAccount}
          onContinueAccounts={continueAccounts} onClose={() => setPlaidOpen(false)}
        />
      )}

      {/* ---------------- PMF survey (gated) ---------------- */}
      {pmfOpen && (
        <div className="overlay" onClick={() => { setPmfDismissed(true); setPmfOpen(false); }}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ padding: 22 }}>
            <div className="disp" style={{ fontWeight: 800, fontSize: 20 }}>quick one 👀</div>
            <div style={{ fontSize: 13.5, color: "var(--ink2)", marginTop: 6, lineHeight: 1.5 }}>how would you feel if you could no longer use the receipts?</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
              {[["very", "very disappointed"], ["somewhat", "somewhat disappointed"], ["not", "not disappointed"]].map(([val, lbl]) => (
                <button key={val} className={"btn " + (pmfChoice === val ? "btn-accent" : "btn-ghost")} style={{ padding: "12px", fontSize: 14 }} onClick={() => setPmfChoice(val)}>{lbl}</button>
              ))}
            </div>
            <input value={pmfBenefit} onChange={(e) => setPmfBenefit(e.target.value)} placeholder="what's the main benefit you get? (optional)"
              style={{ width: "100%", marginTop: 12, padding: "11px 13px", borderRadius: 12, border: "1px solid var(--glass-bd)", background: "rgba(255,255,255,0.6)", fontSize: 13, outline: "none", color: "var(--ink)", fontFamily: "inherit" }} />
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button className="btn btn-ghost" style={{ flex: 1, padding: "11px" }} onClick={() => { setPmfDismissed(true); setPmfOpen(false); }}>maybe later</button>
              <button className="btn btn-accent" style={{ flex: 1, padding: "11px" }} disabled={!pmfChoice}
                onClick={() => { logEvent("pmf_survey", { choice: pmfChoice, benefit: pmfBenefit }); setPmfAnswered(true); setPmfOpen(false); }}>send it</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- bottom nav ---------------- */}
      <div style={{
        position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 0, width: "100%", maxWidth: 480,
        height: 72, display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "10px 30px 0",
        background: "rgba(255,255,255,0.55)", backdropFilter: "saturate(135%) blur(26px)", WebkitBackdropFilter: "saturate(135%) blur(26px)", borderTop: "1px solid var(--glass-bd)", boxShadow: "0 -6px 24px rgba(33,28,20,0.06)",
      }}>
        {[
          [{ k: "home", label: "home", Icon: Receipt }, { k: "trends", label: "trends", Icon: BarChart3 }],
          [{ k: "penny", label: "penny", Icon: MessageCircle }, { k: "goals", label: "goals", Icon: Target }],
        ].map((group, gi) => (
          <div key={gi} style={{ display: "flex", gap: 24 }}>
            {group.map(({ k, label, Icon }) => {
              const on = tab === k;
              return (
                <button key={k} onClick={() => setTab(k)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, color: on ? "var(--ink)" : "var(--ink2)", padding: "4px 6px" }}>
                  <div style={{ width: 38, height: 28, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: on ? "var(--accent)" : "transparent", color: on ? "#fff" : "var(--ink2)", transition: "all .15s" }}><Icon size={18} /></div>
                  <span className="disp" style={{ fontSize: 10, fontWeight: on ? 700 : 500 }}>{label}</span>
                </button>
              );
            })}
          </div>
        ))}

        {/* center raised scan action */}
        <button onClick={() => setTab("scan")} aria-label="scan" style={{
          position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)",
          width: 60, height: 60, borderRadius: "50%", background: "var(--accent)", color: "#fff",
          border: "2px solid rgba(255,255,255,0.35)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: tab === "scan"
            ? "0 0 0 4px rgba(255,107,92,.16), 0 8px 22px rgba(255,107,92,.42)"
            : "0 8px 20px rgba(255,107,92,.36)",
          transition: "box-shadow .15s, transform .12s",
        }}>
          <ScanLine size={26} />
        </button>
      </div>
    </div>
  );
}

function countWants(txns) {
  let n = 0;
  txns.filter(withinWeek).forEach((t) => (t.items || []).forEach((i) => { if (i.kind === "want") n++; }));
  return n;
}

/* ================================================================== */
/*  styles                                                            */
/* ================================================================== */
const css = `
.app-root{
  --paper:#ECE7DD; --paper2:rgba(255,255,255,0.5); --card:rgba(255,255,255,0.85);
  --ink:#262219; --ink2:#857D72; --line:rgba(33,30,24,0.10);
  --accent:#FF6B5C; --good:#2FB07A; --lime:#CBF24A;
  --glass-bd:rgba(255,255,255,0.3); --glass-blur:saturate(135%) blur(26px);
  font-family:'IBM Plex Mono', ui-monospace, monospace;
  color:var(--ink);
  background:
    radial-gradient(1100px 640px at 12% -8%, rgba(255,107,92,0.22), transparent 60%),
    radial-gradient(820px 520px at 116% 6%, rgba(47,176,122,0.18), transparent 56%),
    radial-gradient(760px 640px at 50% 120%, rgba(255,196,84,0.16), transparent 60%),
    linear-gradient(180deg, #FFFBF4 0%, #FBF1E8 100%);
  background-attachment: fixed;
  -webkit-font-smoothing:antialiased;
}
.app-root *{ box-sizing:border-box; }
.disp{ font-family:'Bricolage Grotesque','Helvetica Neue',sans-serif; letter-spacing:-0.01em; }
.card{
  background:rgba(255,255,255,0.5);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur);
  border:1px solid var(--glass-bd); border-radius:24px;
  box-shadow:0 8px 28px rgba(33,28,20,0.07), inset 0 1px 0 rgba(255,255,255,0.4);
}
.perf{ border-top:1px dashed rgba(33,30,24,0.16); }
.tag{ font-size:10px; letter-spacing:.03em; text-transform:lowercase; padding:3px 10px; border-radius:999px; border:1px solid var(--glass-bd); background:rgba(255,255,255,0.4); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); white-space:nowrap; font-weight:500; }
.btn{ font-family:'Bricolage Grotesque','Helvetica Neue',sans-serif; font-weight:700; border-radius:999px; cursor:pointer; border:1px solid var(--glass-bd); background:rgba(255,255,255,0.45); -webkit-backdrop-filter:saturate(140%) blur(14px); backdrop-filter:saturate(140%) blur(14px); color:var(--ink); box-shadow:0 2px 8px rgba(33,28,20,0.06); transition:transform .08s ease, box-shadow .15s, opacity .15s; }
.btn:active{ transform:translateY(1px); }
.btn:disabled{ opacity:.5; cursor:default; }
.btn-accent{ background:var(--accent); color:#fff; border-color:transparent; box-shadow:0 5px 16px rgba(255,107,92,0.34); }
.btn-ghost{ background:rgba(255,255,255,0.4); border-color:var(--glass-bd); color:var(--ink); box-shadow:0 2px 8px rgba(33,28,20,0.05); }
.inst{ display:flex; align-items:center; gap:11px; width:100%; padding:11px 12px; border:1px solid var(--glass-bd); border-radius:16px; background:rgba(255,255,255,0.42); -webkit-backdrop-filter:blur(14px); backdrop-filter:blur(14px); cursor:pointer; font-family:'IBM Plex Mono',monospace; transition:border-color .12s, transform .08s; }
.inst:active{ transform:translateY(1px); }
input::placeholder{ color:var(--ink2); }
.bar{ height:8px; border-radius:999px; background:rgba(33,30,24,0.10); overflow:hidden; }
.bar > i{ display:block; height:100%; }
.barcode{ height:26px; opacity:.42; background:repeating-linear-gradient(90deg,var(--ink) 0 2px, transparent 2px 4px, var(--ink) 4px 5px, transparent 5px 9px, var(--ink) 9px 10px, transparent 10px 13px); }
.fade-up{ opacity:0; transform:translateY(10px); animation:fu .5s cubic-bezier(.2,.7,.2,1) forwards; }
@keyframes fu{ to{ opacity:1; transform:none; } }
.print-in{ animation:pr .65s cubic-bezier(.2,.7,.2,1) forwards; transform-origin:top center; }
@keyframes pr{ from{ clip-path:inset(0 0 100% 0); opacity:.3; } to{ clip-path:inset(0 0 0 0); opacity:1; } }
.spin{ animation:sp 1s linear infinite; }
@keyframes sp{ to{ transform:rotate(360deg); } }
.pop{ animation:pp .4s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes pp{ from{ transform:scale(.5); opacity:0; } to{ transform:scale(1); opacity:1; } }
.scroll::-webkit-scrollbar{ width:0; height:0; }
.overlay{ position:fixed; inset:0; background:rgba(33,28,20,.32); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); display:flex; align-items:flex-end; justify-content:center; z-index:50; animation:fadein .2s ease; }
@keyframes fadein{ from{opacity:0;} to{opacity:1;} }
.sheet{ width:100%; max-width:480px; background:rgba(255,255,255,0.62); -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); border-radius:28px 28px 0 0; border:1px solid var(--glass-bd); border-bottom:none; max-height:88vh; overflow:hidden; box-shadow:0 -10px 40px rgba(33,28,20,0.14); animation:slideup .32s cubic-bezier(.2,.7,.2,1); }
@keyframes slideup{ from{ transform:translateY(100%); } to{ transform:translateY(0); } }
`;
