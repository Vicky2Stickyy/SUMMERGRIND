// Arc 365 — `notify` Edge Function
// Called every minute by pg_cron (supabase/migrations/003_notify_schedule.sql).
// Decides which reminders are due for each user in their own time zone and sends
// them as Web Push messages. Runs server-side only: it uses the service-role key
// (auto-provided by Supabase), which never ships to the app.
//
// Secrets (Dashboard → Edge Functions → Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  — the key pair that signs pushes
//   CRON_SECRET                          — shared with the cron job; anyone without it gets 401
//   VAPID_SUBJECT (optional)             — contact URL sent to push services
//
// The code is plain JavaScript-compatible TypeScript so the crypto and the
// scheduling logic can be unit-tested outside Deno.

import { createClient } from "npm:@supabase/supabase-js@2.119.0";

// ============================== WEB PUSH (RFC 8291 + RFC 8292) ==============================
const te = new TextEncoder();
function b64uEncode(bytes) {
  let s = ""; const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64uDecode(str) {
  const s = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concat(...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0); const out = new Uint8Array(len); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

// VAPID: a short-lived ES256 JWT proving the push came from this app's key pair.
async function vapidAuthHeader(endpoint, vapid) {
  const pub = b64uDecode(vapid.publicKey);                     // 65-byte uncompressed point
  const jwk = { kty: "EC", crv: "P-256", d: vapid.privateKey, x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), ext: true };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = b64uEncode(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEncode(te.encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: vapid.subject,
  })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64uEncode(sig)}, k=${vapid.publicKey}`;
}

// Encrypt the payload for one device (aes128gcm content coding, single record).
async function encryptPayload(plaintext, p256dhB64u, authB64u) {
  const uaPublic = b64uDecode(p256dhB64u);
  const authSecret = b64uDecode(authB64u);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdhSecret, concat(te.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const record = concat(te.encode(plaintext), new Uint8Array([2]));          // 0x02 = last record
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, record));
  const rs = new Uint8Array([0, 0, 16, 0]);                                   // record size 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}

async function sendWebPush(sub, payloadObj, vapid, opts) {
  const body = await encryptPayload(JSON.stringify(payloadObj), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthHeader(sub.endpoint, vapid),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String((opts && opts.ttl) || 3600),
      Urgency: (opts && opts.urgency) || "normal",
    },
    body,
  });
  const text = res.status >= 300 ? clip(await res.text().catch(() => ""), 140) : "";
  return { status: res.status, text };
}

// ============================== SCHEDULING LOGIC (pure) ==============================
const WINDOW_MIN = 30;          // a daily reminder can still go out up to 30 min late (missed runs)
const DAILY_CAP = 4;            // never more than 4 automatic reminders per local day
const DOW_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function localParts(tz, now) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), dow };
}
function toMin(t) { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); }
function inWindow(nowMin, atMin) { const d = (nowMin - atMin + 1440) % 1440; return d < WINDOW_MIN; }
function inQuiet(nowMin, startMin, endMin) {
  if (startMin === endMin) return false;
  return startMin < endMin ? nowMin >= startMin && nowMin < endMin : nowMin >= startMin || nowMin < endMin;
}
function shiftDate(dateStr, days) {
  const d = new Date(dateStr + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function clip(s, n) { s = String(s == null ? "" : s).replace(/[\u0000-\u001F\u007F]/g, ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }

function questsFor(state, dow) {
  const out = [];
  for (const l of (Array.isArray(state.setLists) ? state.setLists : [])) {
    if (!l || l.active === false || !Array.isArray(l.days) || !l.days.includes(dow)) continue;
    for (const it of (Array.isArray(l.items) ? l.items : [])) out.push({ id: `sl-${it.id}`, title: clip(it.title, 40), minutes: Number(it.minutes) || 0, xp: Number(it.xp) || 0 });
  }
  return out;
}
function streakBefore(state, today) {
  const days = state.days || {}; let n = 0; let d = shiftDate(today, -1);
  while (days[d] && Array.isArray(days[d].completedIds) && days[d].completedIds.length > 0 && n < 4000) { n++; d = shiftDate(d, -1); }
  return n;
}

// Returns the automatic reminders due right now for one user (before dedupe/cap).
function planDaily(prefs, state, now) {
  const L = localParts(prefs.tz || "UTC", now);
  if (inQuiet(L.minutes, toMin(prefs.quiet_start), toMin(prefs.quiet_end))) return { local: L, due: [] };
  const name = state.profile && state.profile.name ? clip(state.profile.name, 24) : "";
  const today = (state.days || {})[L.date] || { completedIds: [] };
  const done = new Set(Array.isArray(today.completedIds) ? today.completedIds : []);
  const quests = questsFor(state, L.dow);
  const open = quests.filter(q => !done.has(q.id));
  const due = [];

  if (prefs.morning_on && inWindow(L.minutes, toMin(prefs.morning_time)) && open.length) {
    const first = open[0];
    const streak = streakBefore(state, L.date) + (done.size ? 1 : 0);
    due.push({ kind: "morning", payload: {
      title: `Good morning${name ? `, ${name}` : ""} ☀️`,
      body: `${open.length} quest${open.length === 1 ? "" : "s"} on today's board · first up: ${first.title}${first.minutes ? ` (${first.minutes}m)` : ""}${streak >= 2 ? ` · 🔥 ${streak}-day streak` : ""}`,
      tag: "arc-morning", url: "./?n=quests",
      actions: [{ action: "open-quests", title: "Open Quests" }, { action: "start-timer", title: `Start ${clip(first.title, 18)} ▶` }],
      questId: first.id } });
  }
  if (prefs.sleep_on && inWindow(L.minutes, toMin(prefs.sleep_time)) && !today.sleep) {
    due.push({ kind: "sleep", payload: { title: "😴 Log last night's sleep", body: "Up to +60 XP — takes 10 seconds.", tag: "arc-sleep", url: "./?n=sleep",
      actions: [{ action: "open-sleep", title: "Log sleep" }] } });
  }
  if (prefs.streak_on && inWindow(L.minutes, toMin(prefs.streak_time)) && done.size === 0) {
    const streak = streakBefore(state, L.date);
    if (streak >= 1) {
      const quick = [...open].sort((a, b) => a.minutes - b.minutes).slice(0, 2);
      due.push({ kind: "streak", payload: {
        title: `🔥 Your ${streak}-day streak ends at midnight`,
        body: quick.length ? `Nothing logged today yet. ${quick.map(q => `${q.title}${q.minutes ? ` (${q.minutes}m)` : ""}`).join(" or ")} keeps it alive.` : "Log one quest today to keep it alive.",
        tag: "arc-streak", url: "./?n=quests", actions: [{ action: "open-quests", title: "Open Quests" }] } });
    }
  }
  if (prefs.weekly_on && L.dow === 0 && inWindow(L.minutes, toMin(prefs.weekly_time))) {
    let xp = 0, completed = 0, possible = 0, best = null, bestXp = -1;
    for (let i = 0; i < 7; i++) {
      const d = shiftDate(L.date, -i); const day = (state.days || {})[d];
      const dow = (L.dow - i + 7) % 7; possible += questsFor(state, dow).length;
      if (day) {
        xp += Number(day.xp) || 0; completed += Array.isArray(day.completedIds) ? day.completedIds.length : 0;
        if ((Number(day.xp) || 0) > bestXp) { bestXp = Number(day.xp) || 0; best = dow; }
      }
    }
    const pct = possible ? Math.min(100, Math.round((completed / possible) * 100)) : 0;
    due.push({ kind: "weekly", payload: {
      title: `📈 Your week: ${xp.toLocaleString("en-US")} XP · ${pct}% of quests`,
      body: completed ? `${completed} quests done${best != null && bestXp > 0 ? ` · best day ${DOW_NAMES[best]}` : ""}. New week starts tomorrow — keep the arc going.` : "Fresh week tomorrow — open your board and set the pace.",
      tag: "arc-weekly", url: "./?n=progress", actions: [{ action: "open-progress", title: "See stats" }] } });
  }
  return { local: L, due };
}

// ============================== HANDLER ==============================
function safeEqual(a, b) {
  const x = te.encode(String(a || "")), y = te.encode(String(b || ""));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function handle(req) {
  if (req.method !== "POST" || !Deno.env.get("CRON_SECRET") || !safeEqual(req.headers.get("x-cron-secret"), Deno.env.get("CRON_SECRET"))) {
    return new Response("unauthorized", { status: 401 });
  }
  const vapid = { publicKey: Deno.env.get("VAPID_PUBLIC_KEY"), privateKey: Deno.env.get("VAPID_PRIVATE_KEY"),
                  subject: Deno.env.get("VAPID_SUBJECT") || "https://vicky2stickyy.github.io/summergrind/" };
  if (!vapid.publicKey || !vapid.privateKey) return json({ error: "not configured: add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY secrets" }, 500);
  const serviceKey = serverKey();
  if (!serviceKey) return json({ error: "no server key: neither SUPABASE_SECRET_KEYS nor SUPABASE_SERVICE_ROLE_KEY is set" }, 500);
  const db = createClient(Deno.env.get("SUPABASE_URL"), serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = new Date();
  const stats = { checked: 0, due: 0, sent: 0, failed: 0, pruned: 0, devices: 0, errors: [] };
  // Problems are reported in the response (visible in net._http_response to project admins only), never secrets.
  const note = (stage, err) => { if (stats.errors.length < 5) stats.errors.push(`${stage}: ${clip((err && (err.message || err.code)) || err, 140)}`); };

  const subsCache = new Map();
  const subsFor = async (userId) => {
    if (!subsCache.has(userId)) {
      const { data, error } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
      if (error) note("load devices", error);
      subsCache.set(userId, data || []);
      stats.devices += (data || []).length;
    }
    return subsCache.get(userId);
  };
  const deliver = async (userId, payload, opts) => {
    for (const sub of await subsFor(userId)) {
      try {
        const res = await sendWebPush(sub, payload, vapid, opts);
        if (res.status === 404 || res.status === 410) { await db.from("push_subscriptions").delete().eq("id", sub.id); stats.pruned++; }
        else if (res.status >= 200 && res.status < 300) stats.sent++;
        else { stats.failed++; note(`push service ${res.status} (${new URL(sub.endpoint).hostname})`, res.text || "rejected"); }
      } catch (e) { stats.failed++; note("push send", e); }
    }
  };

  // 1) One-off pushes the app scheduled (quest timer, test). Claimed atomically so
  //    overlapping runs can't send twice.
  const { data: oneOffs, error: oneOffErr } = await db.from("scheduled_pushes").update({ sent_at: now.toISOString() })
    .is("sent_at", null).lte("send_at", now.toISOString()).select("user_id, kind, title, body, quest_id");
  if (oneOffErr) note("claim scheduled pushes", oneOffErr);
  stats.due += (oneOffs || []).length;
  const prefsByUser = new Map();
  const { data: allPrefs, error: prefsErr } = await db.from("notification_prefs").select("*").eq("enabled", true);
  if (prefsErr) note("load settings", prefsErr);
  for (const p of allPrefs || []) prefsByUser.set(p.user_id, p);
  for (const row of oneOffs || []) {
    const p = prefsByUser.get(row.user_id);
    if (!p) { note("skipped push", "reminders are off for this user"); continue; }
    if (row.kind === "timer" && !p.timer_on) continue;
    await deliver(row.user_id, {
      title: clip(row.title, 80), body: clip(row.body, 160), tag: `arc-${row.kind}`,
      url: row.quest_id ? `./?n=complete&q=${encodeURIComponent(row.quest_id)}` : "./?n=quests",
      actions: row.kind === "timer" ? [{ action: "complete", title: "✓ Complete" }, { action: "open-quests", title: "Open" }] : [],
      questId: row.quest_id || null,
    }, { ttl: 1800, urgency: "high" });
  }

  // 2) Daily / weekly reminders, in each user's own time zone.
  for (const prefs of allPrefs || []) {
    stats.checked++;
    let L; try { L = localParts(prefs.tz, now); } catch (_e) { continue; }
    const anyWindow = ["morning", "sleep", "streak", "weekly"].some(k => prefs[`${k}_on`] && inWindow(L.minutes, toMin(prefs[`${k}_time`])));
    if (!anyWindow) continue;
    const { data: row } = await db.from("user_state").select("data").eq("user_id", prefs.user_id).maybeSingle();
    if (!row || !row.data) continue;
    const plan = planDaily(prefs, row.data, now);
    if (!plan.due.length) continue;
    const { count } = await db.from("notification_log").select("kind", { count: "exact", head: true }).eq("user_id", prefs.user_id).eq("local_date", plan.local.date);
    let budget = DAILY_CAP - (count || 0);
    for (const item of plan.due) {
      if (budget <= 0) break;
      // Claim this (user, kind, day) first — the primary key makes it once-per-day even with overlapping runs.
      const { error } = await db.from("notification_log").insert({ user_id: prefs.user_id, kind: item.kind, local_date: plan.local.date });
      if (error) continue; // already sent today
      budget--;
      await deliver(prefs.user_id, item.payload, { ttl: 3600 });
    }
  }
  if (!stats.errors.length) delete stats.errors;
  return json(stats, 200);
}
function json(obj, status) { return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } }); }
// New-style projects inject SUPABASE_SECRET_KEYS (a JSON map, "default" entry); older ones SUPABASE_SERVICE_ROLE_KEY.
function serverKey() {
  try { const m = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); if (m && typeof m.default === "string" && m.default) return m.default; } catch (_e) { /* fall through */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

if (typeof Deno !== "undefined" && Deno.serve) {
  Deno.serve(async (req) => {
    try { return await handle(req); }
    catch (e) { console.error("notify failed", e && e.message); return json({ error: `crashed: ${clip(e && e.message, 160)}` }, 500); }
  });
}
export { b64uEncode, b64uDecode, encryptPayload, vapidAuthHeader, planDaily, localParts, inQuiet, inWindow };
