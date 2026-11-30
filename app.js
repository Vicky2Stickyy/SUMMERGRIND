'use strict';
// Clickjacking defence: GitHub Pages can't send X-Frame-Options / frame-ancestors,
// so refuse to run inside someone else's frame.
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.style.display = 'none'; } throw new Error('framed'); }
  /* =========================================================================
     ARC 365 — REAL DATA ENGINE
     Brand-new accounts start completely at zero. Every number on every tab
     is derived from localStorage, not randomized or hardcoded. The single
     source of truth is STATE.days — a per-date log of what was completed.
  ========================================================================= */

  // ---------- Static content: task library + weekly plan ----------
  const TASK_LIBRARY = {
    "Devos":                          { category: "Faith",      xp: 50,  time: "15m" },
    "Mobility":                       { category: "Fitness",    xp: 40,  time: "15m" },
    "Dynamic Warmup":                 { category: "Fitness",    xp: 30,  time: "10m" },
    "Skill Work (Shooting)":          { category: "Basketball", xp: 150, time: "45m" },
    "Skill Work (Finishing)":         { category: "Basketball", xp: 150, time: "45m" },
    "Skill Work (Shooting & Finishing)": { category: "Basketball", xp: 200, time: "60m" },
    "Light Shoot Around":             { category: "Basketball", xp: 80,  time: "30m" },
    "Low Intensity Hooping Session":  { category: "Basketball", xp: 100, time: "45m" },
    "Stretch":                        { category: "Fitness",    xp: 30,  time: "10m" },
    "Upper Body Work":                { category: "Fitness",    xp: 130, time: "50m" },
    "Lower Body Work":                { category: "Fitness",    xp: 130, time: "50m" },
    "Plyometrics":                    { category: "Fitness",    xp: 100, time: "30m" },
    "Sprints":                        { category: "Fitness",    xp: 100, time: "25m" },
    "Long Distance Run":              { category: "Fitness",    xp: 110, time: "25m" },
    "Hill Sprints":                   { category: "Fitness",    xp: 120, time: "30m" },
    "Cold Outreach":                  { category: "Business",   xp: 120, time: "30m" },
    "Trading":                        { category: "Business",   xp: 100, time: "30m" },
    "Practice Instrument":            { category: "Skills",     xp: 70,  time: "30m" },
    "Work On App":                    { category: "Skills",     xp: 150, time: "60m" },
    "Journal":                        { category: "Faith",      xp: 40,  time: "10m" }
  };

  const WEEKLY_PLAN = {
    1: ["Devos","Mobility","Dynamic Warmup","Skill Work (Shooting)","Stretch","Upper Body Work","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    2: ["Devos","Mobility","Dynamic Warmup","Skill Work (Finishing)","Stretch","Lower Body Work","Plyometrics","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    3: ["Devos","Mobility","Dynamic Warmup","Light Shoot Around","Stretch","Sprints","Long Distance Run","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    4: ["Devos","Mobility","Dynamic Warmup","Skill Work (Shooting)","Stretch","Upper Body Work","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    5: ["Devos","Mobility","Dynamic Warmup","Skill Work (Finishing)","Stretch","Lower Body Work","Hill Sprints","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    6: ["Devos","Mobility","Dynamic Warmup","Skill Work (Shooting & Finishing)","Stretch","Upper Body Work","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"],
    0: ["Devos","Mobility","Dynamic Warmup","Low Intensity Hooping Session","Stretch","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"]
  };
  // WEEKLY_PLAN above is the original hardcoded summer schedule. It is now only used
  // (a) to seed the first set lists for existing users and (b) to resolve quest ids
  // ("<dow>-<idx>") logged in history before set lists existed.

  /* ---------- SET LISTS ----------
     A set list is a named group of daily quests that applies to chosen days of the
     week. Today's Quest Board = every active set list whose days include today. */
  const DAY_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const DAY_LETTER = ["S","M","T","W","T","F","S"];
  const DAY_ORDER = [1,2,3,4,5,6,0]; // display Mon → Sun

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function makeSetItem(title, category, minutes, xp) {
    return { id: uid(), title, category, minutes, xp };
  }
  function libItem(name) {
    const m = TASK_LIBRARY[name];
    return makeSetItem(name, m.category, parseInt(m.time, 10) || 0, m.xp);
  }

  // Re-expresses the old summer WEEKLY_PLAN as set lists (same quests on the same days).
  function seedSummerSetLists() {
    const mk = (name, days, names) => ({ id: uid(), name, days, active: true, items: names.map(libItem) });
    return [
      mk("Summer · Daily Core", [0,1,2,3,4,5,6], ["Devos","Mobility","Dynamic Warmup","Stretch","Cold Outreach","Trading","Practice Instrument","Work On App","Journal","Stretch"]),
      mk("Summer · Shooting + Upper", [1,4], ["Skill Work (Shooting)","Upper Body Work"]),
      mk("Summer · Finishing + Lower", [2,5], ["Skill Work (Finishing)","Lower Body Work"]),
      mk("Summer · Plyos", [2], ["Plyometrics"]),
      mk("Summer · Hill Sprints", [5], ["Hill Sprints"]),
      mk("Summer · Speed Day", [3], ["Light Shoot Around","Sprints","Long Distance Run"]),
      mk("Summer · Saturday Session", [6], ["Skill Work (Shooting & Finishing)","Upper Body Work"]),
      mk("Summer · Recovery Hoops", [0], ["Low Intensity Hooping Session"])
    ];
  }

  function setListsForDow(dow) {
    return (STATE.setLists || []).filter(l => l.active && l.days.includes(dow) && l.items.length);
  }
  function plannedCountForDow(dow) {
    return setListsForDow(dow).reduce((s, l) => s + l.items.length, 0);
  }
  function suggestXpForMinutes(min) { return Math.max(10, Math.round((min || 0) * 2.5 / 10) * 10); }

  const CATEGORY_DEFS = [
    { name: "Basketball", icon: "🏀", color: "#FF7A45" },
    { name: "Faith",      icon: "✝️", color: "#F0367C" },
    { name: "Fitness",    icon: "💪", color: "#9B5DE5" },
    { name: "School",     icon: "🎓", color: "#6C7DFF" },
    { name: "Skills",     icon: "🎯", color: "#C9509B" },
    { name: "Business",   icon: "💼", color: "#FFAD5A" }
  ];

  // Which attributes each category feeds, and what share of the (post-Discipline) XP each gets.
  const CATEGORY_TO_ATTRIBUTES = {
    Basketball: [["Athleticism", 0.6], ["Confidence", 0.4]],
    Faith:      [["Faith", 1.0]],
    Fitness:    [["Strength", 0.4], ["Recovery", 0.3], ["Athleticism", 0.3]],
    School:     [["Knowledge", 1.0]],
    Skills:     [["Creativity", 0.5], ["Knowledge", 0.5]],
    Business:   [["Business", 0.7], ["Leadership", 0.3]]
  };
  const DISCIPLINE_SHARE = 0.2;

  const ATTRIBUTE_DEFS = [
    { name: "Faith",        icon: "✝️", color: "#F0367C", desc: "Grows through devotionals, prayer, and quiet consistency.", earnedBy: "Devos and Journal quests.", suggested: ["Devos", "Journal"] },
    { name: "Discipline",   icon: "🔥", color: "#FF7A45", desc: "The meta-attribute — rises whenever you complete any quest.", earnedBy: "A small share of every completed quest.", suggested: ["Any daily quest"] },
    { name: "Athleticism",  icon: "⚡", color: "#9B5DE5", desc: "General physical capability — speed, explosiveness, conditioning.", earnedBy: "Basketball and Fitness quests.", suggested: ["Sprints", "Skill Work"] },
    { name: "Strength",     icon: "🏋️", color: "#FF5FA2", desc: "Raw physical power built through training blocks.", earnedBy: "Upper Body Work, Lower Body Work.", suggested: ["Upper Body Work", "Lower Body Work"] },
    { name: "Recovery",     icon: "❄️", color: "#4C9EFF", desc: "How well your body bounces back — stretching and mobility.", earnedBy: "Stretch, Mobility.", suggested: ["Stretch", "Mobility"] },
    { name: "Knowledge",    icon: "📚", color: "#6C7DFF", desc: "What you're learning — school and skill-building.", earnedBy: "School and Skills quests.", suggested: ["Work On App"] },
    { name: "Leadership",   icon: "🧭", color: "#E8B84B", desc: "Your ability to guide, coach, and take initiative.", earnedBy: "Business quests.", suggested: ["Cold Outreach"] },
    { name: "Confidence",   icon: "💥", color: "#FF7A45", desc: "Grows from stacking small consistent wins over time.", earnedBy: "Basketball quests.", suggested: ["Skill Work"] },
    { name: "Creativity",   icon: "🎨", color: "#C9509B", desc: "Fed by music practice and creative work on the app.", earnedBy: "Practice Instrument, Work On App.", suggested: ["Practice Instrument", "Work On App"] },
    { name: "Business",     icon: "💼", color: "#FFAD5A", desc: "Your hustle stat — sales, trading, building something real.", earnedBy: "Cold Outreach, Trading.", suggested: ["Cold Outreach", "Trading"] }
  ];

  const SKILL_TREE_DEFS = [
    { name: "Basketball",      icon: "🏀", color: "#FF7A45", match: q => q.category === "Basketball" },
    { name: "Faith",           icon: "✝️", color: "#F0367C", match: q => q.category === "Faith" },
    { name: "Business",        icon: "💼", color: "#FFAD5A", match: q => q.category === "Business" },
    { name: "Coding",          icon: "💻", color: "#6C7DFF", match: q => q.title === "Work On App" },
    { name: "Fitness",         icon: "💪", color: "#9B5DE5", match: q => q.category === "Fitness" },
    { name: "Music",           icon: "🎸", color: "#C9509B", match: q => q.title === "Practice Instrument" },
    { name: "Personal Growth", icon: "🌱", color: "#3DDC97", match: q => q.title === "Journal" }
  ];

  const ACHIEVEMENT_DEFS = [
    { id: "first_quest", icon: "🥇", title: "First Quest Completed", xp: 100, check: s => s.totalCompletions >= 1 },
    { id: "streak_7",    icon: "🔥", title: "7 Day Streak",          xp: 250, check: s => s.longestStreak >= 7 },
    { id: "streak_30",   icon: "🏆", title: "30 Day Streak",         xp: 750, check: s => s.longestStreak >= 30 },
    { id: "level_5",     icon: "⭐", title: "Reached Level 5",       xp: 200, check: s => getLevelInfo(s.totalXP).level >= 5 },
    { id: "level_10",    icon: "🌟", title: "Reached Level 10",      xp: 400, check: s => getLevelInfo(s.totalXP).level >= 10 },
    { id: "quests_50",   icon: "✅", title: "50 Quests Completed",   xp: 300, check: s => s.totalCompletions >= 50 },
    { id: "quests_200",  icon: "💯", title: "200 Quests Completed",  xp: 600, check: s => s.totalCompletions >= 200 },
    { id: "basketball_20", icon: "🏀", title: "20 Basketball Sessions", xp: 300, check: s => (s.categoryCompletions.Basketball || 0) >= 20 },
    { id: "faith_20",    icon: "✝️", title: "20 Faith Quests",       xp: 300, check: s => (s.categoryCompletions.Faith || 0) >= 20 },
    { id: "app_10",      icon: "💻", title: "10 App Work Sessions",  xp: 250, check: s => (s.treeCompletions.Coding || 0) >= 10 }
  ];

  // ---------- State persistence ----------
  // Internal key kept from the app's earlier name — changing it would wipe existing users' saved progress.
  const STORAGE_KEY = "lifeos.state.v1";

  function defaultState() {
    const cats = {}; CATEGORY_DEFS.forEach(c => cats[c.name] = 0);
    const attrs = {}; ATTRIBUTE_DEFS.forEach(a => attrs[a.name] = 0);
    const trees = {}; SKILL_TREE_DEFS.forEach(t => trees[t.name] = 0);
    return {
      createdAt: new Date().toISOString(),
      totalXP: 0,
      totalCompletions: 0,
      currentStreak: 0,
      longestStreak: 0,
      categoryXP: cats,
      categoryCompletions: { ...cats },
      attributeXP: attrs,
      treeCompletions: trees,
      minutesTrained: 0,
      days: {},
      tasks: [],
      setLists: seedSummerSetLists(),
      questArchive: {},
      unlockedAchievements: [],
      achievementDates: {},
      streakFreezes: 0,
      streakFreezeArmed: false,
      appVersion: "1.1.0",
      settingsToggles: { haptic: true },
      profile: { name: '', onboarded: false, namePrompted: false }
    };
  }

  /* =========================================================================
     INPUT VALIDATION / SANITIZATION
     Everything that enters STATE from outside this session — localStorage, an
     imported backup file, or the cloud copy — passes through sanitizeState().
     Unknown keys are dropped, types are coerced, strings are length-capped and
     ids are restricted to a safe charset, so a tampered file cannot smuggle
     markup or junk into the UI. (Rendering also escapes text: defence in depth.)
  ========================================================================= */
  const SLEEP_QUALITY_LABELS = ["Poor", "Fair", "Good", "Great", "Excellent"];
  const PRIORITY_XP = { Low: 60, Medium: 120, High: 220, Critical: 400 };
  const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
  const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
  const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  const CATEGORY_NAMES = ["Basketball","Faith","Fitness","School","Skills","Business"];
  function cleanInt(v, max = 1e9) { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0; }
  function cleanStr(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, max) : ''; }
  function cleanCategory(v) { return CATEGORY_NAMES.includes(v) ? v : null; }
  function cleanIso(v) { return typeof v === 'string' && !isNaN(Date.parse(v)) ? new Date(v).toISOString() : null; }
  function cleanNumMap(obj, allowedKeys) {
    const out = {};
    if (obj && typeof obj === 'object') Object.keys(obj).forEach(k => {
      if (allowedKeys ? allowedKeys.includes(k) : SAFE_ID.test(k)) out[k] = cleanInt(obj[k]);
    });
    return out;
  }
  function cleanSleep(sl) {
    if (sl == null) return null;
    if (typeof sl === 'number') return Number.isFinite(sl) && sl >= 0 && sl <= 24 ? sl : null; // legacy hours format
    if (typeof sl !== 'object') return null;
    const hhmm = v => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)) ? v : null;
    return { bedtime: hhmm(sl.bedtime), wakeTime: hhmm(sl.wakeTime), totalMinutes: cleanInt(sl.totalMinutes, 24 * 60),
             quality: SLEEP_QUALITY_LABELS.includes(sl.quality) ? sl.quality : 'Good', notes: cleanStr(sl.notes, 500) };
  }
  function sanitizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const st = base;
    st.createdAt = cleanIso(raw.createdAt) || base.createdAt;
    ['totalXP','totalCompletions','currentStreak','longestStreak','minutesTrained'].forEach(k => st[k] = cleanInt(raw[k]));
    st.streakFreezes = cleanInt(raw.streakFreezes, 3);
    st.streakFreezeArmed = !!raw.streakFreezeArmed;
    st.rankIndex = raw.rankIndex == null ? null : cleanInt(raw.rankIndex, 999);
    st.categoryXP = Object.assign(base.categoryXP, cleanNumMap(raw.categoryXP, CATEGORY_NAMES));
    st.categoryCompletions = Object.assign(base.categoryCompletions, cleanNumMap(raw.categoryCompletions, CATEGORY_NAMES));
    st.attributeXP = Object.assign(base.attributeXP, cleanNumMap(raw.attributeXP, ATTRIBUTE_DEFS.map(a => a.name)));
    st.treeCompletions = Object.assign(base.treeCompletions, cleanNumMap(raw.treeCompletions, SKILL_TREE_DEFS.map(t => t.name)));

    st.days = {};
    if (raw.days && typeof raw.days === 'object') Object.keys(raw.days).filter(k => DATE_KEY.test(k)).slice(-4000).forEach(k => {
      const d = raw.days[k] || {};
      st.days[k] = {
        completedIds: Array.isArray(d.completedIds) ? [...new Set(d.completedIds.filter(id => typeof id === 'string' && SAFE_ID.test(id)))].slice(0, 300) : [],
        xp: cleanInt(d.xp), minutes: cleanInt(d.minutes),
        sleep: cleanSleep(d.sleep),
        completionXp: cleanNumMap(d.completionXp), timeSpent: cleanNumMap(d.timeSpent)
      };
    });

    st.tasks = (Array.isArray(raw.tasks) ? raw.tasks : []).slice(0, 500).filter(t => t && SAFE_ID.test(String(t.id))).map(t => ({
      id: String(t.id), title: cleanStr(t.title, 120) || 'Untitled', category: cleanCategory(t.category),
      priority: PRIORITY_XP[t.priority] ? t.priority : 'Medium',
      startDate: DATE_KEY.test(t.startDate) ? t.startDate : todayKey(), endDate: DATE_KEY.test(t.endDate) ? t.endDate : todayKey(),
      xp: cleanInt(t.xp, 10000), completed: !!t.completed, completedDate: DATE_KEY.test(t.completedDate) ? t.completedDate : null,
      createdAt: cleanIso(t.createdAt) || new Date().toISOString()
    }));

    if (Array.isArray(raw.setLists)) {
      st.setLists = raw.setLists.slice(0, 50).filter(l => l && SAFE_ID.test(String(l.id))).map(l => ({
        id: String(l.id), name: cleanStr(l.name, 40) || 'Set List', active: l.active !== false,
        days: [...new Set((Array.isArray(l.days) ? l.days : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort(),
        items: (Array.isArray(l.items) ? l.items : []).slice(0, 60).filter(it => it && SAFE_ID.test(String(it.id))).map(it => ({
          id: String(it.id), title: cleanStr(it.title, 60) || 'Quest', category: cleanCategory(it.category) || 'Fitness',
          minutes: Math.max(1, cleanInt(it.minutes, 600)), xp: Math.max(1, cleanInt(it.xp, 1000))
        }))
      }));
    } else {
      st.setLists = migrateTodayToSetLists(st.days, base.setLists);
    }
    st.questArchive = {};
    if (raw.questArchive && typeof raw.questArchive === 'object') Object.keys(raw.questArchive).filter(k => SAFE_ID.test(k)).slice(0, 5000).forEach(k => {
      const a = raw.questArchive[k] || {};
      st.questArchive[k] = { title: cleanStr(a.title, 60), category: cleanCategory(a.category) };
    });
    const achIds = ACHIEVEMENT_DEFS.map(a => a.id);
    st.unlockedAchievements = (Array.isArray(raw.unlockedAchievements) ? raw.unlockedAchievements : []).filter(id => achIds.includes(id));
    st.achievementDates = {};
    if (raw.achievementDates && typeof raw.achievementDates === 'object') achIds.forEach(id => { const v = cleanIso(raw.achievementDates[id]); if (v) st.achievementDates[id] = v; });
    const pr = raw.profile;
    if (pr && typeof pr === 'object') {
      st.profile = { name: cleanStr(pr.name, 24).trim(), onboarded: !!pr.onboarded, namePrompted: !!pr.namePrompted };
    } else {
      // Saved data from before profiles existed: an existing player, so skip the full
      // welcome flow and just ask for their name once.
      st.profile = { name: '', onboarded: true, namePrompted: false };
    }
    const tg = raw.settingsToggles || {};
    Object.keys(base.settingsToggles).forEach(k => { if (typeof tg[k] === 'boolean') st.settingsToggles[k] = tg[k]; });
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (e) { return defaultState(); }
  }

  // First load after set lists were introduced: anything already checked off *today*
  // under the old "<dow>-<idx>" ids is re-keyed onto the matching seeded set-list
  // quest, so today's board doesn't lose its checkmarks. Past days stay as logged.
  function migrateTodayToSetLists(days, lists) {
    const now = new Date();
    const dow = now.getDay();
    const day = days[dateKeyFor(now)];
    if (!day || !day.completedIds) return lists;
    const pool = lists.filter(l => l.days.includes(dow)).flatMap(l => l.items);
    const used = new Set();
    const remap = {};
    WEEKLY_PLAN[dow].forEach((name, i) => {
      const item = pool.find(it => it.title === name && !used.has(it.id));
      if (item) { used.add(item.id); remap[`${dow}-${i}`] = `sl-${item.id}`; }
    });
    day.completedIds = day.completedIds.map(id => remap[id] || id);
    ['completionXp', 'timeSpent'].forEach(f => {
      if (!day[f]) return;
      Object.keys(day[f]).forEach(k => { if (remap[k]) { day[f][remap[k]] = day[f][k]; delete day[f][k]; } });
    });
    return lists;
  }

  let STATE = loadState();
  // Archive keeps the name/category of every set-list quest ever created, so history,
  // stats and reviews still resolve after a quest or whole set list is deleted.
  function archiveSetLists() {
    STATE.setLists.forEach(l => l.items.forEach(it => {
      STATE.questArchive[`sl-${it.id}`] = { title: it.title, category: it.category };
    }));
  }
  archiveSetLists();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE)); }
    catch (e) { /* storage unavailable — app still works in-memory for this session */ }
    if (typeof STATE_REV === 'number') { STATE_REV++; if (typeof schedulePrerender === 'function' && typeof currentView === 'string') schedulePrerender(); }
    if (typeof scheduleCloudPush === 'function') scheduleCloudPush();
  }

  /* =========================================================================
     CUSTOM UI ENGINE — replaces every native browser control (time/date
     pickers, selects, confirm/alert dialogs) with components matching the
     app's own design language.
  ========================================================================= */
  function haptic(ms) {
    if (!STATE.settingsToggles || !STATE.settingsToggles.haptic) return;
    if (navigator.vibrate) navigator.vibrate(ms || 8);
  }

  // ---------- Wheel Time Picker ----------
  const WHEEL_ITEM_H = 44;
  let wheelConfirmCallback = null;

  function buildWheelColumn(colEl, items, selectedIndex) {
    colEl.innerHTML = '<div class="wheel-pad"></div>' + items.map(v => `<div class="wheel-item" data-val="${v}">${v}</div>`).join('') + '<div class="wheel-pad"></div>';
    requestAnimationFrame(() => {
      colEl.scrollTop = selectedIndex * WHEEL_ITEM_H;
      highlightWheelCenter(colEl);
    });
  }

  function highlightWheelCenter(colEl) {
    const idx = Math.round(colEl.scrollTop / WHEEL_ITEM_H);
    const items = colEl.querySelectorAll('.wheel-item');
    items.forEach((item, i) => item.classList.toggle('selected', i === idx));
    return idx;
  }

  function getWheelSelectedValue(colEl) {
    const idx = Math.round(colEl.scrollTop / WHEEL_ITEM_H);
    const items = colEl.querySelectorAll('.wheel-item');
    return items[idx] ? items[idx].dataset.val : items[0].dataset.val;
  }

  function wireWheelColumnScroll(colEl) {
    let lastIdx = -1;
    let scrollTimer = null;
    colEl.addEventListener('scroll', () => {
      const idx = highlightWheelCenter(colEl);
      if (idx !== lastIdx) { lastIdx = idx; haptic(4); }
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        colEl.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: 'smooth' });
      }, 100);
    });
    colEl.addEventListener('click', (e) => {
      const item = e.target.closest('.wheel-item');
      if (!item) return;
      const items = Array.from(colEl.querySelectorAll('.wheel-item'));
      const idx = items.indexOf(item);
      haptic(6);
      colEl.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: 'smooth' });
    });
  }

  let wheelColumnsWired = false;
  function openWheelPicker(title, initialTimeStr24, onConfirm) {
    document.getElementById('wheel-modal-title').innerText = title;
    let h24 = 22, m = 0;
    if (initialTimeStr24) { const parts = initialTimeStr24.split(':').map(Number); h24 = parts[0]; m = parts[1]; }
    const period = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12; if (h12 === 0) h12 = 12;

    const hourItems = Array.from({ length: 12 }, (_, i) => i + 1);
    const minuteItems = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
    const ampmItems = ['AM', 'PM'];

    buildWheelColumn(document.getElementById('wheel-hour'), hourItems, h12 - 1);
    buildWheelColumn(document.getElementById('wheel-minute'), minuteItems, m);
    buildWheelColumn(document.getElementById('wheel-ampm'), ampmItems, period === 'AM' ? 0 : 1);

    if (!wheelColumnsWired) {
      wireWheelColumnScroll(document.getElementById('wheel-hour'));
      wireWheelColumnScroll(document.getElementById('wheel-minute'));
      wireWheelColumnScroll(document.getElementById('wheel-ampm'));
      wheelColumnsWired = true;
    }

    wheelConfirmCallback = onConfirm;
    document.getElementById('wheel-modal-backdrop').classList.add('open');
  }
  function closeWheelPicker() { document.getElementById('wheel-modal-backdrop').classList.remove('open'); wheelConfirmCallback = null; }

  function wireWheelModal() {
    document.getElementById('wheel-cancel-btn').addEventListener('click', closeWheelPicker);
    document.getElementById('wheel-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'wheel-modal-backdrop') closeWheelPicker(); });
    document.getElementById('wheel-confirm-btn').addEventListener('click', () => {
      const hour12 = parseInt(getWheelSelectedValue(document.getElementById('wheel-hour')), 10);
      const minute = parseInt(getWheelSelectedValue(document.getElementById('wheel-minute')), 10);
      const period = getWheelSelectedValue(document.getElementById('wheel-ampm'));
      let hour24 = hour12 % 12;
      if (period === 'PM') hour24 += 12;
      const timeStr = `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      haptic(10);
      const cb = wheelConfirmCallback;
      closeWheelPicker();
      if (cb) cb(timeStr);
    });
  }

  // ---------- Calendar Date Picker ----------
  let calPickerViewDate = new Date();
  let calPickerSelected = null;
  let calPickerMin = null;
  let calConfirmCallback = null;

  function renderCalendarPickerGrid() {
    const year = calPickerViewDate.getFullYear(), month = calPickerViewDate.getMonth();
    document.getElementById('cal-picker-title').innerText = calPickerViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid = document.getElementById('cal-picker-grid');
    grid.innerHTML = '';
    for (let i = 0; i < firstDay; i++) grid.appendChild(document.createElement('div')).className = 'cal-picker-day empty';
    const todayStr = todayKey();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const cell = document.createElement('div');
      cell.className = 'cal-picker-day';
      cell.innerText = d;
      if (dateStr === todayStr) cell.classList.add('today');
      if (dateStr === calPickerSelected) cell.classList.add('selected');
      if (calPickerMin && dateStr < calPickerMin) cell.classList.add('disabled');
      cell.addEventListener('click', () => {
        haptic(6);
        calPickerSelected = dateStr;
        renderCalendarPickerGrid();
      });
      grid.appendChild(cell);
    }
  }

  function openCalendarPicker(initialDateStr, minDateStr, onConfirm) {
    calPickerSelected = initialDateStr || todayKey();
    calPickerMin = minDateStr || null;
    calPickerViewDate = new Date(calPickerSelected + 'T00:00:00');
    calConfirmCallback = onConfirm;
    renderCalendarPickerGrid();
    document.getElementById('calendar-modal-backdrop').classList.add('open');
  }
  function closeCalendarPicker() { document.getElementById('calendar-modal-backdrop').classList.remove('open'); calConfirmCallback = null; }

  function wireCalendarModal() {
    document.getElementById('cal-picker-prev').addEventListener('click', () => {
      haptic(5);
      calPickerViewDate.setMonth(calPickerViewDate.getMonth() - 1);
      renderCalendarPickerGrid();
    });
    document.getElementById('cal-picker-next').addEventListener('click', () => {
      haptic(5);
      calPickerViewDate.setMonth(calPickerViewDate.getMonth() + 1);
      renderCalendarPickerGrid();
    });
    document.getElementById('calendar-cancel-btn').addEventListener('click', closeCalendarPicker);
    document.getElementById('calendar-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'calendar-modal-backdrop') closeCalendarPicker(); });
    document.getElementById('calendar-confirm-btn').addEventListener('click', () => {
      haptic(10);
      const cb = calConfirmCallback;
      const val = calPickerSelected;
      closeCalendarPicker();
      if (cb) cb(val);
    });
  }

  // ---------- Option Picker (replaces <select>) ----------
  function openOptionPicker(title, options, currentValue, onSelect) {
    document.getElementById('option-modal-title').innerText = title;
    const list = document.getElementById('option-modal-list');
    list.innerHTML = '';
    options.forEach(opt => {
      const row = document.createElement('div');
      row.className = `option-row ${opt.value === currentValue ? 'active' : ''}`;
      row.innerHTML = `
        <div class="option-left">${opt.color ? `<span class="option-swatch" style="background:${opt.color};"></span>` : ''}${opt.label}</div>
        <svg class="option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
      `;
      row.addEventListener('click', () => {
        haptic(8);
        closeOptionPicker();
        onSelect(opt);
      });
      list.appendChild(row);
    });
    document.getElementById('option-modal-backdrop').classList.add('open');
  }
  function closeOptionPicker() { document.getElementById('option-modal-backdrop').classList.remove('open'); }

  function wireOptionModal() {
    document.getElementById('option-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'option-modal-backdrop') closeOptionPicker(); });
  }

  // ---------- Confirm Dialog (replaces confirm()/alert()) ----------
  let confirmCallback = null;
  let confirmCancelCallback = null;
  function showConfirm({ icon, title, message, confirmLabel, cancelLabel, danger, hideCancel, onConfirm, onCancel }) {
    document.getElementById('confirm-icon').innerText = icon || '⚠️';
    document.getElementById('confirm-icon').classList.toggle('danger', !!danger);
    document.getElementById('confirm-title').innerText = title || 'Are you sure?';
    document.getElementById('confirm-msg').innerText = message || '';
    const okBtn = document.getElementById('confirm-ok-btn');
    okBtn.innerText = confirmLabel || 'Confirm';
    okBtn.classList.toggle('danger-btn', !!danger);
    document.getElementById('confirm-cancel-btn').style.display = hideCancel ? 'none' : 'block';
    confirmCallback = onConfirm || null;
    confirmCancelCallback = onCancel || null;
    document.getElementById('confirm-cancel-btn').innerText = cancelLabel || 'Cancel';
    document.getElementById('confirm-modal-backdrop').classList.add('open');
  }
  function closeConfirmDialog() { document.getElementById('confirm-modal-backdrop').classList.remove('open'); confirmCallback = null; confirmCancelCallback = null; }

  function wireConfirmModal() {
    document.getElementById('confirm-cancel-btn').addEventListener('click', () => { const cb = confirmCancelCallback; closeConfirmDialog(); if (cb) cb(); });
    document.getElementById('confirm-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'confirm-modal-backdrop') closeConfirmDialog(); });
    document.getElementById('confirm-ok-btn').addEventListener('click', () => {
      haptic(10);
      const cb = confirmCallback;
      closeConfirmDialog();
      if (cb) cb();
    });
  }

  // ---------- Date / level helpers ----------
  function dateKeyFor(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function todayKey() { return dateKeyFor(new Date()); }
  function parseMinutes(timeStr) { const m = parseInt(timeStr, 10); return isNaN(m) ? 0 : m; }
  function categoryForId(id) {
    if (id === 'sleep-log') return null;
    if (id.startsWith('task-')) {
      const task = STATE.tasks.find(t => t.id === id.slice(5));
      return task ? task.category : null;
    }
    if (id.startsWith('sl-')) {
      const a = STATE.questArchive[id];
      return a ? a.category : null;
    }
    const [dow, idx] = id.split('-').map(Number);
    const name = WEEKLY_PLAN[dow] && WEEKLY_PLAN[dow][idx];
    return TASK_LIBRARY[name] ? TASK_LIBRARY[name].category : null;
  }
  function taskNameForId(id) {
    if (id === 'sleep-log') return "Log Last Night's Sleep";
    if (id.startsWith('task-')) {
      const task = STATE.tasks.find(t => t.id === id.slice(5));
      return task ? task.title : null;
    }
    if (id.startsWith('sl-')) {
      const a = STATE.questArchive[id];
      return a ? a.title : null;
    }
    const [dow, idx] = id.split('-').map(Number);
    return (WEEKLY_PLAN[dow] && WEEKLY_PLAN[dow][idx]) || null;
  }
  function getAllDayKeysSorted() { return Object.keys(STATE.days).sort(); }
  function daysSinceCreation() {
    const created = new Date(STATE.createdAt);
    const diff = Math.max(1, Math.round((new Date() - created) / 86400000) + 1);
    return diff;
  }

  const XP_PER_LEVEL = 1200;
  function getLevelInfo(totalXP) {
    const level = Math.floor(totalXP / XP_PER_LEVEL) + 1;
    return { level, intoLevel: totalXP % XP_PER_LEVEL, xpForNext: XP_PER_LEVEL };
  }
  /* =========================================================================
     RANK SYSTEM
     7 tiers. Each tier below Legend has 3 divisions (III → II → I), and every
     tier's divisions take longer to clear than the last, so early ranks come
     fast and the top ranks mean something. Rank is driven by Level (total XP).
  ========================================================================= */
  const RANK_TIERS = [
    { name: "Recruit",   levelsPerDiv: 1, c1: "#D4D4D8", c2: "#52525B", glow: "rgba(161,161,170,0.45)", motto: "Every grind starts somewhere.", ornament: 1 },
    { name: "Grinder",   levelsPerDiv: 2, c1: "#F2B184", c2: "#8E4E26", glow: "rgba(232,164,114,0.5)",  motto: "Putting in the reps nobody sees.", ornament: 2 },
    { name: "Contender", levelsPerDiv: 3, c1: "#F4F4F5", c2: "#7C7C88", glow: "rgba(228,228,231,0.45)", motto: "Now you're in the conversation.", ornament: 3 },
    { name: "Vanguard",  levelsPerDiv: 4, c1: "#FFDC8A", c2: "#B07A1C", glow: "rgba(255,210,122,0.5)",  motto: "Leading from the front.", ornament: 4 },
    { name: "Elite",     levelsPerDiv: 5, c1: "#CFA8FF", c2: "#5B25A8", glow: "rgba(155,93,229,0.6)",   motto: "Discipline is your default.", ornament: 5 },
    { name: "Titan",     levelsPerDiv: 6, c1: "#FF8DBB", c2: "#A3164E", glow: "rgba(240,54,124,0.6)",   motto: "Built different. Proven daily.", ornament: 6 },
    { name: "Legend",    levelsPerDiv: 0, c1: "#FFB37A", c2: "#9B5DE5", glow: "rgba(255,122,69,0.6)",   motto: "The standard others chase.", ornament: 7, gradient: true }
  ];
  const DIV_NUMERALS = ["III", "II", "I"];

  // Flattened ladder: [{ tier, tierIdx, div (0..2 or null), minLevel, index }]
  const RANK_LADDER = (() => {
    const out = []; let lvl = 1;
    RANK_TIERS.forEach((t, ti) => {
      if (!t.levelsPerDiv) { out.push({ tier: t, tierIdx: ti, div: null, minLevel: lvl }); return; }
      for (let d = 0; d < 3; d++) { out.push({ tier: t, tierIdx: ti, div: d, minLevel: lvl }); lvl += t.levelsPerDiv; }
    });
    out.forEach((r, i) => r.index = i);
    return out;
  })();

  function getRankInfo(totalXP) {
    const { level } = getLevelInfo(totalXP);
    let idx = 0;
    RANK_LADDER.forEach((r, i) => { if (level >= r.minLevel) idx = i; });
    const rank = RANK_LADDER[idx];
    const next = RANK_LADDER[idx + 1] || null;
    const startXP = (rank.minLevel - 1) * XP_PER_LEVEL;
    const endXP = next ? (next.minLevel - 1) * XP_PER_LEVEL : null;
    const pct = next ? Math.min(1, (totalXP - startXP) / (endXP - startXP)) : 1;
    return { ...rank, level, next, pct, xpToNext: next ? endXP - totalXP : 0,
             label: rank.div == null ? rank.tier.name : `${rank.tier.name} ${DIV_NUMERALS[rank.div]}` };
  }
  function rankLabel(r) { return r.div == null ? r.tier.name : `${r.tier.name} ${DIV_NUMERALS[r.div]}`; }
  function getRankName(level) { return rankLabel(getRankInfo((level - 1) * XP_PER_LEVEL)); }

  // Custom SVG badge. Shape grows with the tier: chevrons → star → wings → crown.
  let emblemSeq = 0;
  function rankEmblemSVG(tierIdx, div, cls) {
    const t = RANK_TIERS[tierIdx];
    const u = `re${++emblemSeq}`;
    const o = t.ornament;
    const metal = t.gradient
      ? `<linearGradient id="${u}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C59BFF"/><stop offset="0.5" stop-color="#F0367C"/><stop offset="1" stop-color="#FF9A5A"/></linearGradient>`
      : `<linearGradient id="${u}m" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="${t.c1}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient>`;
    const shield = "M60 22 L98 38 V66 C98 90 82 106 60 114 C38 106 22 90 22 66 V38 Z";
    const inner  = "M60 31 L90 44 V66 C90 85 77 98 60 105 C43 98 30 85 30 66 V44 Z";
    const wing = "M25 46 C13 43 5 49 2 58 C8 56 13 56 18 58 C9 62 5 70 5 79 C11 73 16 71 21 72 C14 78 12 86 14 93 C19 86 24 83 29 83 Z";
    const star = (cx, cy, R, r) => { let pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rad = i % 2 ? r : R; pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`); } return pts.join(' '); };
    const chev = y => `<path d="M45 ${y + 8} L60 ${y} L75 ${y + 8}" fill="none" stroke="url(#${u}m)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
    let center = '';
    if (o === 1) center = chev(63);
    else if (o === 2) center = chev(56) + chev(70);
    else if (o === 3) center = chev(50) + chev(63) + chev(76);
    else center = `<polygon points="${star(60, 68, o >= 7 ? 20 : 17, o >= 7 ? 8.5 : 7.2)}" fill="url(#${u}m)" stroke="rgba(255,255,255,0.55)" stroke-width="1"/>`;
    const wings = o >= 5 ? `<g fill="url(#${u}m)" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"><path d="${wing}"/><path d="${wing}" transform="translate(120,0) scale(-1,1)"/></g>` : '';
    const crown = o >= 6 ? `<path d="M40 31 L43 12 L52 22 L60 5 L68 22 L77 12 L80 31 Z" fill="url(#${u}m)" stroke="rgba(255,255,255,0.5)" stroke-width="1" stroke-linejoin="round"/>${o >= 7 ? '<circle cx="60" cy="9" r="2.6" fill="#fff"/>' : ''}` : '';
    const rays = o >= 7 ? `<g opacity="0.55" stroke="url(#${u}m)" stroke-width="2" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${(60 + 50 * Math.cos(a)).toFixed(1)}" y1="${(68 + 50 * Math.sin(a)).toFixed(1)}" x2="${(60 + 58 * Math.cos(a)).toFixed(1)}" y2="${(68 + 58 * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>` : '';
    const pips = div == null ? '' : `<g>${[0, 1, 2].map(i => `<rect x="${47 + i * 10}" y="117" width="7" height="3" rx="1.5" fill="${i <= div ? '#fff' : 'rgba(255,255,255,0.22)'}"/>`).join('')}</g>`;
    return `<svg class="rank-emblem ${cls || ''}" viewBox="0 0 120 122" role="img" aria-label="${escapeHtml(t.name)}${div == null ? '' : ' ' + DIV_NUMERALS[div]} rank">
      <defs>${metal}
        <linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0.28)"/><stop offset="0.45" stop-color="rgba(255,255,255,0.05)"/><stop offset="1" stop-color="rgba(0,0,0,0.25)"/></linearGradient>
        <radialGradient id="${u}d" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="rgba(40,30,56,0.55)"/><stop offset="1" stop-color="rgba(6,4,10,0.85)"/></radialGradient>
      </defs>
      ${rays}${wings}
      <path d="${shield}" fill="url(#${u}m)"/>
      <path d="${inner}" fill="url(#${u}d)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
      ${center}
      <path d="${shield}" fill="url(#${u}g)"/>
      <path d="M60 25 L95 40 V48 C80 41 40 41 25 48 V40 Z" fill="rgba(255,255,255,0.18)"/>
      ${crown}${pips}
    </svg>`;
  }

  // Shows a full-screen celebration when the player climbs into a new rank.
  function checkRankUp() {
    const r = getRankInfo(STATE.totalXP);
    if (STATE.rankIndex == null) { STATE.rankIndex = r.index; saveState(); return; }
    if (r.index > STATE.rankIndex) {
      STATE.rankIndex = r.index; saveState();
      const ov = document.getElementById('rankup-overlay');
      if (!ov) return;
      document.getElementById('ru-emblem-wrap').innerHTML = rankEmblemSVG(r.tierIdx, r.div, 'ru-emblem');
      document.getElementById('ru-name').innerText = r.label;
      document.getElementById('ru-motto').innerText = r.tier.motto;
      haptic(60);
      requestAnimationFrame(() => ov.classList.add('open'));
    } else if (r.index < STATE.rankIndex) {
      STATE.rankIndex = r.index; saveState(); // undoing a quest can drop you back a division, silently
    }
  }

  // Flavor title under the name — deliberately different words from the rank tiers.
  function getCharacterTitle(level) {
    if (level < 3) return '"Fresh Start"';
    if (level < 6) return '"The Committed"';
    if (level < 10) return '"The Disciplined"';
    if (level < 15) return '"The Builder"';
    if (level < 20) return '"The Relentless"';
    if (level < 40) return '"The Unbreakable"';
    return '"The Immortal"';
  }
  function bossDifficulty(streak) { return streak < 10 ? "Building" : streak < 20 ? "Hard" : "Elite"; }

  function recomputeStreak() {
    let streak = 0;
    let freezeAvailable = STATE.streakFreezeArmed;
    let freezeConsumedThisPass = false;
    const cursor = new Date();
    const hasToday = STATE.days[todayKey()] && STATE.days[todayKey()].completedIds.length > 0;
    if (!hasToday) cursor.setDate(cursor.getDate() - 1);
    while (true) {
      const key = dateKeyFor(cursor);
      const day = STATE.days[key];
      if (day && day.completedIds.length > 0) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (freezeAvailable && !freezeConsumedThisPass) {
        // Bridge this single missed day: the streak neither grows nor breaks here.
        freezeConsumedThisPass = true;
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    }
    if (freezeConsumedThisPass) STATE.streakFreezeArmed = false;
    STATE.currentStreak = streak;
    STATE.longestStreak = Math.max(STATE.longestStreak, streak);
  }

  // ---------- Quests engine ----------
  /* Day being viewed on the Quest Board: 0 = today, 1 = yesterday, 2 = two days ago.
     Catching up is limited to MAX_CATCHUP_DAYS so streaks stay honest. */
  const MAX_CATCHUP_DAYS = 2;
  let viewOffset = 0;
  function viewDate() { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - viewOffset); return d; }
  function viewKey() { return dateKeyFor(viewDate()); }
  function buildQuestsForView() { return buildTodaysQuests(viewDate()); }
  function todaysQuests() { return viewOffset === 0 ? quests : buildTodaysQuests(new Date()); }

  function buildTodaysQuests(date) {
    date = date || new Date();
    const isToday = dateKeyFor(date) === todayKey();
    const dow = date.getDay();
    const dayLog = STATE.days[dateKeyFor(date)];
    const fixedQuests = [];
    setListsForDow(dow).forEach(list => {
      list.items.forEach(item => {
        const id = `sl-${item.id}`;
        const completed = !!(dayLog && dayLog.completedIds.includes(id));
        const earnedXp = (completed && dayLog.completionXp && dayLog.completionXp[id] != null) ? dayLog.completionXp[id] : item.xp;
        const timeSpent = (completed && dayLog.timeSpent && dayLog.timeSpent[id] != null) ? dayLog.timeSpent[id] : null;
        fixedQuests.push({ id, title: item.title, category: item.category, xp: earnedXp, baseXp: item.xp, time: `${item.minutes}m`, timeSpent, completed, listId: list.id, listName: list.name });
      });
    });
    const sleepCompleted = !!(dayLog && dayLog.sleep);
    const sleepQuest = {
      id: 'sleep-log',
      title: "Log Last Night's Sleep",
      category: null,
      xp: sleepCompleted ? sleepXpForMinutes(sleepMinutesOf(dayLog)) : null,
      time: null,
      completed: sleepCompleted,
      isSleepQuest: true
    };
    return isToday ? [sleepQuest, ...fixedQuests] : fixedQuests;
  }
  let quests = buildTodaysQuests();

  window.handleQuestCheckClick = function(id) {
    const quest = quests.find(q => q.id === id);
    if (!quest) return;
    haptic(8);
    if (quest.isSleepQuest) { openSleepModal(); return; }
    if (quest.completed) { window.toggleQuest(id); return; } // undo is instant, no modal needed
    openTimeModal(id);
    const t = readTimer();
    if (t && t.questId === id) {
      const mins = Math.max(1, Math.round(timerElapsedMs(t) / 60000));
      document.getElementById('time-custom-input').value = mins;
      updateTimeXpPreview(mins);
      document.getElementById('time-timer-note').style.display = 'block';
      document.getElementById('time-timer-note').innerText = `⏱ Timer: ${formatClock(timerElapsedMs(t))} — prefilled ${mins} min`;
    }
  };

  function renderQuestCard(container, q) {
    const div = document.createElement('div');
    div.className = `quest-card ${q.completed ? 'completed' : ''}`;
    let metaHTML;
    if (q.isSleepQuest) {
      metaHTML = q.completed
        ? `<span>😴 Logged</span><span class="quest-xp">+${q.xp} XP</span>`
        : `<span>😴 Tap to log bedtime & wake time</span><span class="quest-xp">Up to 60 XP</span>`;
    } else {
      const timeLabel = q.completed ? `Spent: ${q.timeSpent != null ? q.timeSpent + 'm' : q.time}` : `Target: ${q.time}`;
      metaHTML = `<span>${escapeHtml(q.category)}</span><span>${timeLabel}</span><span class="quest-xp">+${q.xp} XP</span>`;
    }
    let timerHTML = '';
    if (!q.isSleepQuest && !q.completed && viewOffset === 0) {
      const t = readTimer();
      const mine = t && t.questId === q.id;
      if (mine) {
        div.classList.add('timing');
        timerHTML = `<div class="quest-timer active">
          <span class="qt-live ${t.startedAt ? '' : 'paused'}" data-timer-live>${formatClock(timerElapsedMs(t))}</span>
          <div class="qt-btns">
            <button class="qt-btn" data-action="${t.startedAt ? 'timer-pause' : 'timer-resume'}" data-id="${escapeHtml(q.id)}" aria-label="${t.startedAt ? 'Pause' : 'Resume'} timer">${t.startedAt ? '❚❚' : '▶'}</button>
            <button class="qt-btn" data-action="timer-stop" data-id="${escapeHtml(q.id)}" aria-label="Discard timer">✕</button>
          </div></div>`;
      } else {
        timerHTML = `<button class="quest-timer qt-start" data-action="timer-start" data-id="${escapeHtml(q.id)}" aria-label="Start timer for ${escapeHtml(q.title)}">▶</button>`;
      }
    }
    div.innerHTML = `
      <button class="quest-check" data-action="quest-check" data-id="${escapeHtml(q.id)}">
        <div class="check-circle">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
        </div>
      </button>
      <div class="quest-details">
        <div class="quest-title">${escapeHtml(q.title)}</div>
        <div class="quest-meta">${metaHTML}</div>
      </div>
      ${timerHTML}
    `;
    container.appendChild(div);
  }

  function renderQuests() {
    const container = document.getElementById('full-quest-list');
    container.innerHTML = '';
    let lastList = null;
    quests.forEach(q => {
      if (q.listId && q.listId !== lastList) {
        lastList = q.listId;
        const inList = quests.filter(x => x.listId === q.listId);
        const head = document.createElement('div');
        head.className = 'quest-group-head';
        head.innerHTML = `<span>${escapeHtml(q.listName)}</span><span class="qgh-count">${inList.filter(x => x.completed).length}/${inList.length}</span>`;
        container.appendChild(head);
      }
      renderQuestCard(container, q);
    });
    if (!quests.some(q => q.listId)) {
      const empty = document.createElement('div');
      empty.className = 'empty-hint';
      empty.innerHTML = `No set lists are scheduled for ${new Date().toLocaleDateString('en-US', { weekday: 'long' })}.<br><button class="add-task-btn" style="margin-top:12px;" data-action="open-setlists">Manage Set Lists</button>`;
      container.appendChild(empty);
    }
    updateDial();
    updateCategoryDials();
  }

  const DIAL_CIRCUMFERENCE = 2 * Math.PI * 68;
  function updateDial() {
    const dialFillEl = document.getElementById('dial-fill');
    dialFillEl.style.strokeDasharray = `${DIAL_CIRCUMFERENCE}`;
    const tq = todaysQuests();
    const total = tq.length;
    const completed = tq.filter(q => q.completed).length;
    const pct = total ? completed / total : 0;
    document.getElementById('dial-num').innerText = completed;
    document.getElementById('dial-total').innerText = total;
    dialFillEl.style.strokeDashoffset = `${DIAL_CIRCUMFERENCE * (1 - pct)}`;
  }

  function updateGreeting() {
    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour < 12) greeting = 'Good morning';
    else if (hour < 18) greeting = 'Good afternoon';
    const name = STATE.profile && STATE.profile.name;
    document.getElementById('greeting').innerText = name ? `${greeting}, ${name}` : greeting;
  }

  function setQuestDate() {
    const d = viewDate();
    const label = viewOffset === 0 ? 'Today' : viewOffset === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long' });
    document.getElementById('quest-date-label').innerText = label;
    document.getElementById('quest-date-sub').innerText = d.toLocaleDateString('en-US', { weekday: viewOffset > 1 ? undefined : 'long', month: 'long', day: 'numeric' });
    document.getElementById('day-prev-btn').disabled = viewOffset >= MAX_CATCHUP_DAYS;
    document.getElementById('day-next-btn').disabled = viewOffset === 0;
    const banner = document.getElementById('catchup-banner');
    banner.style.display = viewOffset === 0 ? 'none' : 'block';
    banner.innerHTML = viewOffset === 0 ? '' : `<b>Catching up on ${escapeHtml(label.toLowerCase() === 'yesterday' ? 'yesterday' : label)}.</b> Check-offs count toward that day and your streak. You can go back up to ${MAX_CATCHUP_DAYS} days.`;
    document.getElementById('view-quests').classList.toggle('viewing-past', viewOffset > 0);
  }
  function setViewOffset(n) {
    viewOffset = Math.max(0, Math.min(MAX_CATCHUP_DAYS, n));
    quests = buildQuestsForView();
    setQuestDate();
    renderQuests();
  }

  const QCAT_CIRCUMFERENCE = 2 * Math.PI * 25;
  function updateCategoryDials() {
    document.querySelectorAll('.qcat-ring-fill').forEach(ring => { ring.style.strokeDasharray = `${QCAT_CIRCUMFERENCE}`; });
    CATEGORY_DEFS.forEach(cat => {
      const inCat = quests.filter(q => q.category === cat.name);
      const total = inCat.length;
      const completed = inCat.filter(q => q.completed).length;
      const pct = total ? completed / total : 0;
      const ring = document.querySelector(`.qcat-ring-fill[data-ring="${cat.name}"]`);
      if (ring) ring.style.strokeDashoffset = `${QCAT_CIRCUMFERENCE * (1 - pct)}`;
      const frac = document.querySelector(`.qcat-frac[data-frac="${cat.name}"]`);
      if (frac) frac.innerText = `${completed}/${total}`;
    });
  }

  function showXpFlyout(xp) {
    const flyout = document.getElementById('xp-flyout');
    flyout.innerText = `+${xp} XP`;
    flyout.style.animation = 'none';
    void flyout.offsetWidth;
    flyout.style.animation = 'floatUp 1.2s ease forwards';
  }

  function checkAchievements() {
    const key = todayKey();
    ACHIEVEMENT_DEFS.forEach(a => {
      if (!STATE.unlockedAchievements.includes(a.id) && a.check(STATE)) {
        STATE.unlockedAchievements.push(a.id);
        STATE.achievementDates[a.id] = new Date().toISOString();
        STATE.totalXP += a.xp;
        if (STATE.days[key]) STATE.days[key].xp += a.xp;
        if (a.id === 'streak_7' || a.id === 'streak_30') {
          STATE.streakFreezes = Math.min(3, (STATE.streakFreezes || 0) + 1);
        }
      }
    });
  }

  /* ============ QUEST TIMER ============
     One quest can be timed at a time. Stored on this device only (not synced), and
     survives closing the app: elapsed time is derived from timestamps, not a counter. */
  const TIMER_KEY = 'arc365.timer.v1';
  let timerTick = null;
  function readTimer() { try { const t = JSON.parse(localStorage.getItem(TIMER_KEY)); return t && SAFE_ID.test(t.questId) ? t : null; } catch (e) { return null; } }
  function writeTimer(t) { try { t ? localStorage.setItem(TIMER_KEY, JSON.stringify(t)) : localStorage.removeItem(TIMER_KEY); } catch (e) {} syncTimerUI(); }
  function clearTimer() { const t = readTimer(); if (t) cancelTimerPush(t); writeTimer(null); }
  function timerElapsedMs(t) { return Math.max(0, (t.accMs || 0) + (t.startedAt ? Date.now() - t.startedAt : 0)); }
  function formatClock(ms) {
    const total = Math.floor(ms / 1000), h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  function startTimer(id) {
    const q = quests.find(x => x.id === id);
    if (!q) return;
    const cur = readTimer();
    const begin = () => { haptic(12); const old = readTimer(); if (old) cancelTimerPush(old); writeTimer({ questId: id, title: q.title, startedAt: Date.now(), accMs: 0, day: todayKey() }); renderQuests(); scheduleTimerPush(); };
    if (cur && cur.questId !== id && timerElapsedMs(cur) > 60000) {
      showConfirm({ icon: '⏱', title: 'Switch timer?', message: `"${cur.title}" has ${formatClock(timerElapsedMs(cur))} on its timer. Starting a new one discards it.`, confirmLabel: 'Switch', onConfirm: begin });
    } else begin();
  }
  function pauseTimer() { const t = readTimer(); if (!t || !t.startedAt) return; haptic(8); cancelTimerPush(t); t.accMs = timerElapsedMs(t); t.startedAt = null; t.pushId = null; writeTimer(t); renderQuests(); }
  function resumeTimer() { const t = readTimer(); if (!t || t.startedAt) return; haptic(8); t.startedAt = Date.now(); writeTimer(t); renderQuests(); scheduleTimerPush(); }
  function stopTimer() { haptic(8); clearTimer(); renderQuests(); }

  // Updates only the visible clock text once a second — no re-render.
  function syncTimerUI() {
    const t = readTimer();
    const pill = document.getElementById('timer-pill');
    const paint = () => {
      const tt = readTimer();
      if (!tt) return;
      const txt = formatClock(timerElapsedMs(tt));
      document.querySelectorAll('[data-timer-live]').forEach(el => { el.textContent = txt; });
      document.getElementById('timer-pill-time').textContent = txt;
    };
    if (t) {
      document.getElementById('timer-pill-title').textContent = t.title;
      pill.classList.toggle('paused', !t.startedAt);
      pill.classList.toggle('show', currentView !== 'quests');
      paint();
      clearInterval(timerTick);
      timerTick = t.startedAt ? setInterval(paint, 1000) : null;
    } else {
      pill.classList.remove('show');
      clearInterval(timerTick); timerTick = null;
    }
  }

  /* ============ TIME-BASED DYNAMIC XP ============ */
  let pendingTimeQuestId = null;

  function computeTimeBasedXP(minutesSpent, targetMinutes, maxXp) {
    if (!targetMinutes || targetMinutes <= 0) return maxXp;
    const ratio = minutesSpent / targetMinutes;
    if (ratio >= 1) {
      const overageRatio = Math.min(ratio - 1, 1); // cap the bonus window at 2x target time
      const bonus = Math.round(maxXp * 0.15 * overageRatio);
      return maxXp + bonus;
    }
    return Math.round(maxXp * ratio);
  }

  function openTimeModal(questId) {
    const quest = quests.find(q => q.id === questId);
    if (!quest) return;
    pendingTimeQuestId = questId;
    document.getElementById('time-modal-quest-name').innerText = quest.title;
    document.getElementById('time-custom-input').value = '';
    document.querySelectorAll('.time-quick-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('time-xp-preview-val').innerText = '0 XP';
    document.getElementById('time-timer-note').style.display = 'none';
    document.getElementById('time-modal-backdrop').classList.add('open');
  }
  function closeTimeModal() { document.getElementById('time-modal-backdrop').classList.remove('open'); pendingTimeQuestId = null; }

  function updateTimeXpPreview(minutes) {
    const quest = quests.find(q => q.id === pendingTimeQuestId);
    if (!quest) return;
    const targetMinutes = parseMinutes(quest.time);
    const xp = computeTimeBasedXP(minutes, targetMinutes, quest.xp);
    document.getElementById('time-xp-preview-val').innerText = `${xp} XP`;
  }

  function wireTimeModal() {
    document.getElementById('time-cancel-btn').addEventListener('click', closeTimeModal);
    document.getElementById('time-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'time-modal-backdrop') closeTimeModal(); });
    document.querySelectorAll('.time-quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        haptic(8);
        document.querySelectorAll('.time-quick-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('time-custom-input').value = '';
        updateTimeXpPreview(parseInt(btn.dataset.min, 10));
      });
    });
    document.getElementById('time-custom-input').addEventListener('input', (e) => {
      document.querySelectorAll('.time-quick-btn').forEach(b => b.classList.remove('active'));
      const val = parseInt(e.target.value, 10);
      updateTimeXpPreview(isNaN(val) ? 0 : val);
    });
    document.getElementById('time-save-btn').addEventListener('click', () => {
      const activeBtn = document.querySelector('.time-quick-btn.active');
      const customVal = parseInt(document.getElementById('time-custom-input').value, 10);
      const minutesSpent = activeBtn ? parseInt(activeBtn.dataset.min, 10) : customVal;
      if (!minutesSpent || minutesSpent <= 0) { document.getElementById('time-custom-input').focus(); return; }
      const t = readTimer();
      if (t && t.questId === pendingTimeQuestId) clearTimer();
      completeQuestWithTime(pendingTimeQuestId, minutesSpent);
      closeTimeModal();
    });
  }

  function completeQuestWithTime(id, minutesSpent) {
    const quest = quests.find(q => q.id === id);
    if (!quest || quest.completed) return;
    const targetMinutes = parseMinutes(quest.time);
    const earnedXp = computeTimeBasedXP(minutesSpent, targetMinutes, quest.xp);

    const key = viewKey();
    if (!STATE.days[key]) STATE.days[key] = { completedIds: [], xp: 0, minutes: 0, sleep: null, completionXp: {}, timeSpent: {} };
    const day = STATE.days[key];

    quest.completed = true;
    quest.xp = earnedXp;
    quest.timeSpent = minutesSpent;
    day.completedIds.push(id);
    day.xp += earnedXp;
    day.minutes += minutesSpent;
    day.completionXp[id] = earnedXp;
    day.timeSpent[id] = minutesSpent;

    STATE.totalXP += earnedXp;
    STATE.totalCompletions += 1;
    STATE.minutesTrained += minutesSpent;
    STATE.categoryXP[quest.category] = (STATE.categoryXP[quest.category] || 0) + earnedXp;
    STATE.categoryCompletions[quest.category] = (STATE.categoryCompletions[quest.category] || 0) + 1;

    const disciplineCut = Math.round(earnedXp * DISCIPLINE_SHARE);
    STATE.attributeXP.Discipline = (STATE.attributeXP.Discipline || 0) + disciplineCut;
    const remaining = earnedXp - disciplineCut;
    (CATEGORY_TO_ATTRIBUTES[quest.category] || []).forEach(([attr, share]) => {
      STATE.attributeXP[attr] = (STATE.attributeXP[attr] || 0) + Math.round(remaining * share);
    });
    SKILL_TREE_DEFS.forEach(t => { if (t.match(quest)) STATE.treeCompletions[t.name] = (STATE.treeCompletions[t.name] || 0) + 1; });

    recomputeStreak();
    if (navigator.vibrate) navigator.vibrate(50);
    showXpFlyout(earnedXp);
    checkAchievements();

    saveState();
    renderQuests();
    updateHomeStats();
  }

  // Un-completing a quest is instant (no modal) — reverses the exact XP/time that was earned,
  // falling back to the fixed quest.xp/time for completions logged before this update existed.
  window.toggleQuest = function(id) {
    const quest = quests.find(q => q.id === id);
    if (!quest || !quest.completed) return;
    const key = viewKey();
    const day = STATE.days[key];
    if (!day) return;

    const earnedXp = (day.completionXp && day.completionXp[id] != null) ? day.completionXp[id] : quest.xp;
    const minutesSpent = (day.timeSpent && day.timeSpent[id] != null) ? day.timeSpent[id] : parseMinutes(quest.time);

    quest.completed = false;
    quest.xp = quest.baseXp != null ? quest.baseXp : earnedXp;
    quest.timeSpent = null;
    day.completedIds = day.completedIds.filter(x => x !== id);
    day.xp = Math.max(0, day.xp - earnedXp);
    day.minutes = Math.max(0, day.minutes - minutesSpent);
    delete day.completionXp[id];
    delete day.timeSpent[id];

    STATE.totalXP = Math.max(0, STATE.totalXP - earnedXp);
    STATE.totalCompletions = Math.max(0, STATE.totalCompletions - 1);
    STATE.minutesTrained = Math.max(0, STATE.minutesTrained - minutesSpent);
    STATE.categoryXP[quest.category] = Math.max(0, (STATE.categoryXP[quest.category] || 0) - earnedXp);
    STATE.categoryCompletions[quest.category] = Math.max(0, (STATE.categoryCompletions[quest.category] || 0) - 1);

    const disciplineCut = Math.round(earnedXp * DISCIPLINE_SHARE);
    STATE.attributeXP.Discipline = Math.max(0, (STATE.attributeXP.Discipline || 0) - disciplineCut);
    const remaining = earnedXp - disciplineCut;
    (CATEGORY_TO_ATTRIBUTES[quest.category] || []).forEach(([attr, share]) => {
      STATE.attributeXP[attr] = Math.max(0, (STATE.attributeXP[attr] || 0) - Math.round(remaining * share));
    });
    SKILL_TREE_DEFS.forEach(t => { if (t.match(quest)) STATE.treeCompletions[t.name] = Math.max(0, (STATE.treeCompletions[t.name] || 0) - 1); });

    recomputeStreak();
    saveState();
    renderQuests();
    updateHomeStats();
  };

  /* ============ TASKS & PROJECTS (user-created, priority + date range) ============ */
  const PRIORITY_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const PRIORITY_CLASS = p => (PRIORITY_XP[p] ? p : 'Medium').toLowerCase();

  function computeTaskXP(priority, startDate, endDate) {
    const base = PRIORITY_XP[priority] || 100;
    if (!startDate || !endDate) return base;
    const days = Math.max(1, Math.round((new Date(endDate + 'T00:00:00') - new Date(startDate + 'T00:00:00')) / 86400000) + 1);
    const durationBonus = Math.min(days, 30) * 10;
    return base + durationBonus;
  }

  function addTask(title, category, priority, startDate, endDate) {
    const xp = computeTaskXP(priority, startDate, endDate);
    STATE.tasks.push({
      id: `t${Date.now()}`, title, category: category || null, priority,
      startDate, endDate, xp, completed: false, completedDate: null,
      createdAt: new Date().toISOString()
    });
    saveState();
    renderTasks();
  }

  window.deleteTask = function(id) {
    showConfirm({
      icon: '🗑️', title: 'Delete this task?', message: "This can't be undone.",
      confirmLabel: 'Delete', danger: true,
      onConfirm: () => {
        const task = STATE.tasks.find(t => t.id === id);
        if (task && task.completed) { window.toggleTask(id); } // unwind its XP/stats first
        STATE.tasks = STATE.tasks.filter(t => t.id !== id);
        saveState();
        renderTasks();
      }
    });
  };

  window.toggleTask = function(id) {
    const task = STATE.tasks.find(t => t.id === id);
    if (!task) return;
    const key = todayKey();
    if (!STATE.days[key]) STATE.days[key] = { completedIds: [], xp: 0, minutes: 0, sleep: null, completionXp: {}, timeSpent: {} };
    const day = STATE.days[key];
    const marker = `task-${task.id}`;
    const disciplineCut = Math.round(task.xp * DISCIPLINE_SHARE);

    if (!task.completed) {
      task.completed = true;
      task.completedDate = key;
      day.completedIds.push(marker);
      day.xp += task.xp;
      STATE.totalXP += task.xp;
      STATE.totalCompletions += 1;
      STATE.attributeXP.Discipline = (STATE.attributeXP.Discipline || 0) + disciplineCut;
      if (task.category) {
        STATE.categoryXP[task.category] = (STATE.categoryXP[task.category] || 0) + task.xp;
        STATE.categoryCompletions[task.category] = (STATE.categoryCompletions[task.category] || 0) + 1;
        const remaining = task.xp - disciplineCut;
        (CATEGORY_TO_ATTRIBUTES[task.category] || []).forEach(([attr, share]) => {
          STATE.attributeXP[attr] = (STATE.attributeXP[attr] || 0) + Math.round(remaining * share);
        });
        SKILL_TREE_DEFS.forEach(t => { if (t.match({ category: task.category, title: task.title })) STATE.treeCompletions[t.name] = (STATE.treeCompletions[t.name] || 0) + 1; });
      }
      recomputeStreak();
      if (navigator.vibrate) navigator.vibrate(50);
      showXpFlyout(task.xp);
      checkAchievements();
    } else {
      task.completed = false;
      task.completedDate = null;
      day.completedIds = day.completedIds.filter(x => x !== marker);
      day.xp = Math.max(0, day.xp - task.xp);
      STATE.totalXP = Math.max(0, STATE.totalXP - task.xp);
      STATE.totalCompletions = Math.max(0, STATE.totalCompletions - 1);
      STATE.attributeXP.Discipline = Math.max(0, (STATE.attributeXP.Discipline || 0) - disciplineCut);
      if (task.category) {
        STATE.categoryXP[task.category] = Math.max(0, (STATE.categoryXP[task.category] || 0) - task.xp);
        STATE.categoryCompletions[task.category] = Math.max(0, (STATE.categoryCompletions[task.category] || 0) - 1);
        const remaining = task.xp - disciplineCut;
        (CATEGORY_TO_ATTRIBUTES[task.category] || []).forEach(([attr, share]) => {
          STATE.attributeXP[attr] = Math.max(0, (STATE.attributeXP[attr] || 0) - Math.round(remaining * share));
        });
        SKILL_TREE_DEFS.forEach(t => { if (t.match({ category: task.category, title: task.title })) STATE.treeCompletions[t.name] = Math.max(0, (STATE.treeCompletions[t.name] || 0) - 1); });
      }
      recomputeStreak();
    }

    saveState();
    renderTasks();
    updateHomeStats();
  };

  function taskStatus(task) {
    if (task.completed) return { label: "Completed", cls: "done" };
    const today = new Date(todayKey() + 'T00:00:00');
    const start = new Date(task.startDate + 'T00:00:00');
    const end = new Date(task.endDate + 'T00:00:00');
    if (today < start) return { label: `Starts ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, cls: "upcoming" };
    if (today > end) return { label: "Overdue", cls: "overdue" };
    const daysLeft = Math.round((end - today) / 86400000);
    return { label: daysLeft === 0 ? "Due today" : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`, cls: "active" };
  }

  function renderTasks() {
    const list = document.getElementById('task-list');
    list.innerHTML = '';
    if (STATE.tasks.length === 0) {
      list.innerHTML = `<div class="empty-hint" style="padding:20px 4px;">No tasks yet — add a one-off project or goal with its own deadline and priority.</div>`;
      return;
    }
    const sorted = [...STATE.tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.priority !== b.priority) return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      return new Date(a.endDate + 'T00:00:00') - new Date(b.endDate + 'T00:00:00');
    });
    sorted.forEach(task => {
      const status = taskStatus(task);
      const catDef = CATEGORY_DEFS.find(c => c.name === task.category);
      const card = document.createElement('div');
      card.className = `task-item-card ${task.completed ? 'completed' : ''}`;
      card.innerHTML = `
        <button class="quest-check" data-action="task-toggle" data-id="${escapeHtml(task.id)}">
          <div class="check-circle">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
          </div>
        </button>
        <div class="quest-details">
          <div class="task-item-top">
            <div class="quest-title">${escapeHtml(task.title)}</div>
            <button class="task-delete" data-action="task-delete" data-id="${escapeHtml(task.id)}" aria-label="Delete task">✕</button>
          </div>
          <div class="quest-meta">
            ${catDef ? `<span>${catDef.icon} ${catDef.name}</span> • ` : ''}<span class="priority-badge priority-${PRIORITY_CLASS(task.priority)}">${escapeHtml(PRIORITY_XP[task.priority] ? task.priority : 'Medium')}</span> • <span class="task-status status-${status.cls}">${status.label}</span> • <span class="quest-xp">+${Number(task.xp) || 0} XP</span>
          </div>
          <div class="task-dates">${new Date(task.startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} → ${new Date(task.endDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
        </div>
      `;
      list.appendChild(card);
    });
  }

  function formatDateDisplay(dateStr) {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function to12Hour(h, m) {
    const period = h >= 12 ? 'PM' : 'AM';
    let h12 = h % 12; if (h12 === 0) h12 = 12;
    return `${h12}:${String(m).padStart(2, '0')} ${period}`;
  }
  function formatTimeDisplay(timeStr24) {
    const [h, m] = timeStr24.split(':').map(Number);
    return to12Hour(h, m);
  }

  function setFieldBtnValue(btnId, textId, value, displayText) {
    const btn = document.getElementById(btnId);
    btn.dataset.value = value;
    btn.classList.toggle('placeholder', !value);
    document.getElementById(textId).innerText = displayText;
  }

  function updateTaskXpPreview() {
    const priority = document.getElementById('task-priority-btn').dataset.value;
    const start = document.getElementById('task-start-btn').dataset.value;
    const end = document.getElementById('task-end-btn').dataset.value;
    const errorEl = document.getElementById('task-form-error');
    const saveBtn = document.getElementById('task-save-btn');
    if (start && end && new Date(end + 'T00:00:00') < new Date(start + 'T00:00:00')) {
      errorEl.style.display = 'block';
      saveBtn.setAttribute('disabled', 'disabled');
      document.getElementById('task-xp-preview-val').innerText = '—';
      return;
    }
    errorEl.style.display = 'none';
    saveBtn.removeAttribute('disabled');
    document.getElementById('task-xp-preview-val').innerText = `${computeTaskXP(priority, start, end)} XP`;
  }

  const TASK_CATEGORY_OPTIONS = [
    { value: '', label: 'None', color: 'var(--text-faint)' },
    { value: 'Basketball', label: '🏀 Basketball', color: '#FF7A45' },
    { value: 'Faith', label: '✝️ Faith', color: '#F0367C' },
    { value: 'Fitness', label: '💪 Fitness', color: '#9B5DE5' },
    { value: 'School', label: '🎓 School', color: '#6C7DFF' },
    { value: 'Skills', label: '🎯 Skills', color: '#C9509B' },
    { value: 'Business', label: '💼 Business', color: '#FFAD5A' }
  ];
  const TASK_PRIORITY_OPTIONS = [
    { value: 'Low', label: 'Low', color: '#6C7DFF' },
    { value: 'Medium', label: 'Medium', color: '#9B5DE5' },
    { value: 'High', label: 'High', color: '#F0367C' },
    { value: 'Critical', label: 'Critical', color: '#FF3B30' }
  ];

  function openTaskModal() {
    document.getElementById('task-title-input').value = '';
    setFieldBtnValue('task-category-btn', 'task-category-btn-text', '', 'None');
    setFieldBtnValue('task-priority-btn', 'task-priority-btn-text', 'Medium', 'Medium');
    const today = new Date();
    const inWeek = new Date(today); inWeek.setDate(today.getDate() + 7);
    setFieldBtnValue('task-start-btn', 'task-start-btn-text', dateKeyFor(today), formatDateDisplay(dateKeyFor(today)));
    setFieldBtnValue('task-end-btn', 'task-end-btn-text', dateKeyFor(inWeek), formatDateDisplay(dateKeyFor(inWeek)));
    updateTaskXpPreview();
    document.getElementById('task-modal-backdrop').classList.add('open');
  }
  function closeTaskModal() { document.getElementById('task-modal-backdrop').classList.remove('open'); }

  function wireTaskModal() {
    document.getElementById('open-task-modal-btn').addEventListener('click', () => { haptic(); openTaskModal(); });
    document.getElementById('task-cancel-btn').addEventListener('click', closeTaskModal);
    document.getElementById('task-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'task-modal-backdrop') closeTaskModal(); });

    document.getElementById('task-category-btn').addEventListener('click', () => {
      openOptionPicker('Category', TASK_CATEGORY_OPTIONS, document.getElementById('task-category-btn').dataset.value, (opt) => {
        setFieldBtnValue('task-category-btn', 'task-category-btn-text', opt.value, opt.label);
        updateTaskXpPreview();
      });
    });
    document.getElementById('task-priority-btn').addEventListener('click', () => {
      openOptionPicker('Priority', TASK_PRIORITY_OPTIONS, document.getElementById('task-priority-btn').dataset.value, (opt) => {
        setFieldBtnValue('task-priority-btn', 'task-priority-btn-text', opt.value, opt.label);
        updateTaskXpPreview();
      });
    });
    document.getElementById('task-start-btn').addEventListener('click', () => {
      openCalendarPicker(document.getElementById('task-start-btn').dataset.value || todayKey(), null, (dateStr) => {
        setFieldBtnValue('task-start-btn', 'task-start-btn-text', dateStr, formatDateDisplay(dateStr));
        updateTaskXpPreview();
      });
    });
    document.getElementById('task-end-btn').addEventListener('click', () => {
      const startVal = document.getElementById('task-start-btn').dataset.value;
      openCalendarPicker(document.getElementById('task-end-btn').dataset.value || startVal || todayKey(), startVal || null, (dateStr) => {
        setFieldBtnValue('task-end-btn', 'task-end-btn-text', dateStr, formatDateDisplay(dateStr));
        updateTaskXpPreview();
      });
    });

    document.getElementById('task-save-btn').addEventListener('click', () => {
      const title = document.getElementById('task-title-input').value.trim();
      if (!title) { document.getElementById('task-title-input').focus(); return; }
      const category = document.getElementById('task-category-btn').dataset.value;
      const priority = document.getElementById('task-priority-btn').dataset.value;
      const start = document.getElementById('task-start-btn').dataset.value;
      const end = document.getElementById('task-end-btn').dataset.value;
      if (!start || !end || new Date(end + 'T00:00:00') < new Date(start + 'T00:00:00')) return;
      addTask(title, category, priority, start, end);
      closeTaskModal();
    });
  }

  /* ============ SET LIST MANAGER / EDITOR ============ */
  const SL_CATEGORY_OPTIONS = TASK_CATEGORY_OPTIONS.filter(o => o.value);
  let slDraft = null;          // working copy of the set list being edited
  let slEditingItemId = null;  // item loaded into the add/edit box, if any
  let slXpTouched = false;     // stop auto-suggesting XP once the user types their own

  function refreshQuestBoard() {
    archiveSetLists();
    saveState();
    quests = buildQuestsForView();
    renderQuests();
    updateHomeStats();
  }

  function dayDotsHTML(days) {
    return `<div class="sl-day-dots">${DAY_ORDER.map(d => `<span class="sl-day-dot ${days.includes(d) ? 'on' : ''}">${DAY_LETTER[d]}</span>`).join('')}</div>`;
  }

  function renderSetListManager() {
    const wrap = document.getElementById('setlist-manager-list');
    wrap.innerHTML = '';
    const today = new Date().getDay();
    if (!STATE.setLists.length) {
      wrap.innerHTML = `<div class="empty-hint" style="padding:16px 4px;">No set lists yet. Create one to fill your Quest Board.</div>`;
      return;
    }
    STATE.setLists.forEach(list => {
      const mins = list.items.reduce((s, it) => s + (it.minutes || 0), 0);
      const xp = list.items.reduce((s, it) => s + (it.xp || 0), 0);
      const isToday = list.active && list.days.includes(today);
      const card = document.createElement('div');
      card.className = `sl-card ${list.active ? '' : 'inactive'}`;
      card.innerHTML = `
        <button class="sl-card-main" data-edit="${list.id}">
          <div class="sl-card-name">${escapeHtml(list.name)}${isToday ? '<span class="sl-today-tag">• Today</span>' : ''}</div>
          ${dayDotsHTML(list.days)}
          <div class="sl-card-sub">${list.items.length} quest${list.items.length === 1 ? '' : 's'} • ${mins}m • ${xp} XP</div>
        </button>
        <button class="toggle ${list.active ? 'on' : ''}" data-toggle="${list.id}" aria-label="Turn ${escapeHtml(list.name)} ${list.active ? 'off' : 'on'}"><div class="toggle-knob"></div></button>
      `;
      wrap.appendChild(card);
    });
    wrap.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => { haptic(8); openSetListEditor(b.dataset.edit); }));
    wrap.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      haptic(8);
      const list = STATE.setLists.find(l => l.id === b.dataset.toggle);
      if (!list) return;
      list.active = !list.active;
      refreshQuestBoard();
      renderSetListManager();
    }));
  }

  window.openSetListManager = function() {
    haptic(8);
    renderSetListManager();
    document.getElementById('setlist-manager-backdrop').classList.add('open');
  };
  function closeSetListManager() { document.getElementById('setlist-manager-backdrop').classList.remove('open'); }

  function openSetListEditor(listId) {
    const existing = listId ? STATE.setLists.find(l => l.id === listId) : null;
    slDraft = existing
      ? JSON.parse(JSON.stringify(existing))
      : { id: uid(), name: '', days: [1,2,3,4,5], active: true, items: [], isNew: true };
    document.getElementById('setlist-editor-title').innerText = existing ? 'Edit Set List' : 'New Set List';
    document.getElementById('sl-name-input').value = slDraft.name;
    document.getElementById('sl-delete-btn').style.display = existing ? 'block' : 'none';
    document.getElementById('sl-error').style.display = 'none';
    resetSlItemForm();
    renderSlDayChips();
    renderSlItems();
    closeSetListManager();
    document.getElementById('setlist-editor-backdrop').classList.add('open');
  }
  function closeSetListEditor(backToManager) {
    document.getElementById('setlist-editor-backdrop').classList.remove('open');
    slDraft = null;
    if (backToManager) { renderSetListManager(); document.getElementById('setlist-manager-backdrop').classList.add('open'); }
  }

  function renderSlDayChips() {
    const row = document.getElementById('sl-day-chips');
    row.innerHTML = DAY_ORDER.map(d => `<button type="button" class="day-chip ${slDraft.days.includes(d) ? 'on' : ''}" data-day="${d}" aria-label="${DAY_SHORT[d]}">${DAY_LETTER[d]}</button>`).join('');
    row.querySelectorAll('.day-chip').forEach(chip => chip.addEventListener('click', () => {
      haptic(6);
      const d = parseInt(chip.dataset.day, 10);
      slDraft.days = slDraft.days.includes(d) ? slDraft.days.filter(x => x !== d) : [...slDraft.days, d];
      renderSlDayChips();
    }));
  }

  function renderSlItems() {
    const wrap = document.getElementById('sl-items');
    wrap.innerHTML = '';
    if (!slDraft.items.length) {
      wrap.innerHTML = `<div class="empty-hint" style="padding:10px 4px 14px;">No quests yet — add your first one below.</div>`;
      return;
    }
    slDraft.items.forEach((it, i) => {
      const cat = CATEGORY_DEFS.find(c => c.name === it.category);
      const row = document.createElement('div');
      row.className = `sl-item-row ${it.id === slEditingItemId ? 'editing' : ''}`;
      row.innerHTML = `
        <button class="sl-move" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button>
        <button class="sl-item-main" data-edit-item="${it.id}">
          <div class="sl-item-title">${escapeHtml(it.title)}</div>
          <div class="sl-item-meta">${cat ? cat.icon + ' ' + cat.name : ''} • ${it.minutes}m • <span class="quest-xp">${it.xp} XP</span></div>
        </button>
        <button class="task-delete" data-del-item="${it.id}" aria-label="Remove">✕</button>
      `;
      wrap.appendChild(row);
    });
    wrap.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.up, 10);
      if (i <= 0) return;
      haptic(6);
      [slDraft.items[i - 1], slDraft.items[i]] = [slDraft.items[i], slDraft.items[i - 1]];
      renderSlItems();
    }));
    wrap.querySelectorAll('[data-edit-item]').forEach(b => b.addEventListener('click', () => {
      const it = slDraft.items.find(x => x.id === b.dataset.editItem);
      if (!it) return;
      haptic(6);
      slEditingItemId = it.id;
      slXpTouched = true;
      document.getElementById('sl-item-title').value = it.title;
      setSlCategory(it.category);
      document.getElementById('sl-item-min').value = it.minutes;
      document.getElementById('sl-item-xp').value = it.xp;
      document.getElementById('sl-item-add-btn').innerText = 'Update Quest';
      renderSlItems();
    }));
    wrap.querySelectorAll('[data-del-item]').forEach(b => b.addEventListener('click', () => {
      haptic(8);
      slDraft.items = slDraft.items.filter(x => x.id !== b.dataset.delItem);
      if (slEditingItemId === b.dataset.delItem) resetSlItemForm();
      renderSlItems();
    }));
  }

  function setSlCategory(value) {
    const opt = SL_CATEGORY_OPTIONS.find(o => o.value === value) || SL_CATEGORY_OPTIONS[0];
    setFieldBtnValue('sl-item-cat-btn', 'sl-item-cat-text', opt.value, opt.label);
  }

  function resetSlItemForm() {
    slEditingItemId = null;
    slXpTouched = false;
    document.getElementById('sl-item-title').value = '';
    document.getElementById('sl-item-min').value = 30;
    document.getElementById('sl-item-xp').value = suggestXpForMinutes(30);
    document.getElementById('sl-item-add-btn').innerText = '+ Add Quest';
    const catBtn = document.getElementById('sl-item-cat-btn');
    setSlCategory(catBtn.dataset.value || 'Fitness');
  }

  function showSlError(msg) {
    const el = document.getElementById('sl-error');
    el.innerText = msg;
    el.style.display = msg ? 'block' : 'none';
  }

  function commitSlItem() {
    const title = document.getElementById('sl-item-title').value.trim();
    if (!title) { document.getElementById('sl-item-title').focus(); return false; }
    const minutes = Math.max(1, Math.min(600, parseInt(document.getElementById('sl-item-min').value, 10) || 0));
    const xp = Math.max(1, Math.min(1000, parseInt(document.getElementById('sl-item-xp').value, 10) || suggestXpForMinutes(minutes)));
    const category = document.getElementById('sl-item-cat-btn').dataset.value || 'Fitness';
    if (slEditingItemId) {
      const it = slDraft.items.find(x => x.id === slEditingItemId);
      if (it) Object.assign(it, { title, category, minutes, xp });
    } else {
      slDraft.items.push(makeSetItem(title, category, minutes, xp));
    }
    haptic(10);
    showSlError('');
    resetSlItemForm();
    renderSlItems();
    return true;
  }

  function wireSetLists() {
    document.getElementById('setlist-manager-close-btn').addEventListener('click', closeSetListManager);
    document.getElementById('setlist-manager-backdrop').addEventListener('click', (e) => { if (e.target.id === 'setlist-manager-backdrop') closeSetListManager(); });
    document.getElementById('setlist-new-btn').addEventListener('click', () => { haptic(8); openSetListEditor(null); });

    document.getElementById('sl-cancel-btn').addEventListener('click', () => closeSetListEditor(true));
    document.getElementById('setlist-editor-backdrop').addEventListener('click', (e) => { if (e.target.id === 'setlist-editor-backdrop') closeSetListEditor(true); });

    document.querySelectorAll('.day-preset').forEach(b => b.addEventListener('click', () => {
      haptic(6);
      slDraft.days = { weekdays: [1,2,3,4,5], weekends: [0,6], all: [0,1,2,3,4,5,6], none: [] }[b.dataset.preset];
      renderSlDayChips();
    }));

    document.getElementById('sl-item-cat-btn').addEventListener('click', () => {
      openOptionPicker('Category', SL_CATEGORY_OPTIONS, document.getElementById('sl-item-cat-btn').dataset.value, (opt) => setSlCategory(opt.value));
    });
    // Typing a name from the original quest library pre-fills its category/time/XP.
    document.getElementById('sl-item-title').addEventListener('input', (e) => {
      const lib = TASK_LIBRARY[e.target.value.trim()];
      if (!lib || slEditingItemId) return;
      setSlCategory(lib.category);
      document.getElementById('sl-item-min').value = parseInt(lib.time, 10);
      document.getElementById('sl-item-xp').value = lib.xp;
      slXpTouched = true;
    });
    document.getElementById('sl-item-min').addEventListener('input', (e) => {
      if (slXpTouched) return;
      document.getElementById('sl-item-xp').value = suggestXpForMinutes(parseInt(e.target.value, 10));
    });
    document.getElementById('sl-item-xp').addEventListener('input', () => { slXpTouched = true; });
    document.getElementById('sl-item-add-btn').addEventListener('click', commitSlItem);
    document.getElementById('sl-item-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commitSlItem(); } });

    document.getElementById('sl-save-btn').addEventListener('click', () => {
      // A quest typed into the box but not yet added counts too.
      if (document.getElementById('sl-item-title').value.trim()) commitSlItem();
      const name = document.getElementById('sl-name-input').value.trim();
      if (!name) { showSlError('Give this set list a name.'); document.getElementById('sl-name-input').focus(); return; }
      if (!slDraft.days.length) { showSlError('Pick at least one day.'); return; }
      if (!slDraft.items.length) { showSlError('Add at least one quest.'); return; }
      const { isNew, ...list } = slDraft;
      list.name = name;
      list.days = [...list.days].sort();
      if (isNew) STATE.setLists.push(list);
      else STATE.setLists = STATE.setLists.map(l => l.id === list.id ? list : l);
      haptic(15);
      refreshQuestBoard();
      closeSetListEditor(true);
    });

    document.getElementById('sl-delete-btn').addEventListener('click', () => {
      const id = slDraft && slDraft.id;
      const name = document.getElementById('sl-name-input').value.trim() || 'this set list';
      showConfirm({
        icon: '🗑️', title: 'Delete set list?', danger: true, confirmLabel: 'Delete',
        message: `"${name}" will be removed from your Quest Board. XP and history you've already earned stay.`,
        onConfirm: () => {
          STATE.setLists = STATE.setLists.filter(l => l.id !== id);
          refreshQuestBoard();
          closeSetListEditor(true);
        }
      });
    });
  }

  // ---------- Sleep logging (tap the Home Sleep card, or the Sleep Quest) ----------

  function sleepMinutesOf(day) {
    if (!day || day.sleep == null) return null;
    if (typeof day.sleep === 'number') return Math.round(day.sleep * 60); // legacy format from the old prompt()-based logger
    return day.sleep.totalMinutes;
  }

  function sleepXpForMinutes(minutes) {
    if (minutes == null) return 0;
    const hours = minutes / 60;
    if (hours < 5) return 5;
    if (hours < 6) return 15;
    if (hours < 7) return 25;
    if (hours < 8) return 40;
    if (hours < 9) return 60;
    return 45;
  }

  function calcSleepDuration(bedtime, wake) {
    if (!bedtime || !wake) return null;
    const [bh, bm] = bedtime.split(':').map(Number);
    const [wh, wm] = wake.split(':').map(Number);
    let bedMinutes = bh * 60 + bm;
    let wakeMinutes = wh * 60 + wm;
    if (wakeMinutes <= bedMinutes) wakeMinutes += 24 * 60; // wrapped past midnight
    return wakeMinutes - bedMinutes;
  }

  function formatMinutes(total) {
    const h = Math.floor(total / 60), m = total % 60;
    return `${h}h ${m}m`;
  }

  function updateSleepPreview() {
    const bedtime = document.getElementById('sleep-bedtime-btn').dataset.value;
    const wake = document.getElementById('sleep-waketime-btn').dataset.value;
    const total = calcSleepDuration(bedtime, wake);
    if (total == null) {
      document.getElementById('sleep-total-val').innerText = '—';
      document.getElementById('sleep-xp-hint').innerText = 'Set both times to see your XP';
      return;
    }
    document.getElementById('sleep-total-val').innerText = formatMinutes(total);
    document.getElementById('sleep-xp-hint').innerText = `+${sleepXpForMinutes(total)} XP for this session`;
  }

  function setSleepQuality(qVal) {
    document.querySelectorAll('.quality-chip').forEach(c => c.classList.toggle('active', c.dataset.q === String(qVal)));
  }

  function openSleepModal() {
    const key = todayKey();
    const day = STATE.days[key];
    const existing = day && typeof day.sleep === 'object' ? day.sleep : null;
    if (existing) {
      setFieldBtnValue('sleep-bedtime-btn', 'sleep-bedtime-btn-text', existing.bedtime, formatTimeDisplay(existing.bedtime));
      setFieldBtnValue('sleep-waketime-btn', 'sleep-waketime-btn-text', existing.wakeTime, formatTimeDisplay(existing.wakeTime));
      setSleepQuality(SLEEP_QUALITY_LABELS.indexOf(existing.quality) >= 0 ? SLEEP_QUALITY_LABELS.indexOf(existing.quality) : 2);
    } else {
      setFieldBtnValue('sleep-bedtime-btn', 'sleep-bedtime-btn-text', '', 'Select time');
      setFieldBtnValue('sleep-waketime-btn', 'sleep-waketime-btn-text', '', 'Select time');
      setSleepQuality(2);
    }
    document.getElementById('sleep-notes-input').value = existing ? (existing.notes || '') : '';
    updateSleepPreview();
    document.getElementById('sleep-modal-backdrop').classList.add('open');
  }
  function closeSleepModal() { document.getElementById('sleep-modal-backdrop').classList.remove('open'); }

  function saveSleepEntry() {
    const bedtime = document.getElementById('sleep-bedtime-btn').dataset.value;
    const wake = document.getElementById('sleep-waketime-btn').dataset.value;
    const totalMinutes = calcSleepDuration(bedtime, wake);
    if (totalMinutes == null) { showConfirm({ icon: '😴', title: 'Missing a time', message: 'Set both a bedtime and a wake time before saving.', confirmLabel: 'Got it', hideCancel: true }); return; }
    const activeChip = document.querySelector('.quality-chip.active');
    const quality = SLEEP_QUALITY_LABELS[activeChip ? parseInt(activeChip.dataset.q, 10) : 2];
    const notes = document.getElementById('sleep-notes-input').value.trim();

    const key = todayKey();
    if (!STATE.days[key]) STATE.days[key] = { completedIds: [], xp: 0, minutes: 0, sleep: null, completionXp: {}, timeSpent: {} };
    const day = STATE.days[key];
    const alreadyLogged = !!day.sleep;
    const previousXp = alreadyLogged ? sleepXpForMinutes(sleepMinutesOf(day)) : 0;
    const newXp = sleepXpForMinutes(totalMinutes);

    day.sleep = { bedtime, wakeTime: wake, totalMinutes, quality, notes };

    // Reconcile XP: remove whatever this entry earned before (if editing), then apply the new amount.
    day.xp += (newXp - previousXp);
    STATE.totalXP += (newXp - previousXp);
    STATE.attributeXP.Recovery = Math.max(0, (STATE.attributeXP.Recovery || 0) + (newXp - previousXp));

    if (!alreadyLogged) {
      day.completedIds.push('sleep-log');
      STATE.totalCompletions += 1;
      recomputeStreak();
      haptic(30);
      showXpFlyout(newXp);
      checkAchievements();
    }

    saveState();
    quests = buildQuestsForView();
    renderQuests();
    updateHomeStats();
    closeSleepModal();
  }

  function wireSleepModal() {
    document.getElementById('sleep-stat-card').addEventListener('click', () => { haptic(); openSleepModal(); });
    document.getElementById('sleep-cancel-btn').addEventListener('click', closeSleepModal);
    document.getElementById('sleep-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'sleep-modal-backdrop') closeSleepModal(); });
    document.getElementById('sleep-bedtime-btn').addEventListener('click', () => {
      openWheelPicker('Bedtime', document.getElementById('sleep-bedtime-btn').dataset.value || '22:00', (timeStr) => {
        setFieldBtnValue('sleep-bedtime-btn', 'sleep-bedtime-btn-text', timeStr, formatTimeDisplay(timeStr));
        updateSleepPreview();
      });
    });
    document.getElementById('sleep-waketime-btn').addEventListener('click', () => {
      openWheelPicker('Wake Time', document.getElementById('sleep-waketime-btn').dataset.value || '07:00', (timeStr) => {
        setFieldBtnValue('sleep-waketime-btn', 'sleep-waketime-btn-text', timeStr, formatTimeDisplay(timeStr));
        updateSleepPreview();
      });
    });
    document.querySelectorAll('.quality-chip').forEach(chip => {
      chip.addEventListener('click', () => { haptic(); setSleepQuality(chip.dataset.q); });
    });
    document.getElementById('sleep-save-btn').addEventListener('click', saveSleepEntry);
  }

  // ---------- Home stats ----------
  function updateHomeStats() {
    const { level, intoLevel, xpForNext } = getLevelInfo(STATE.totalXP);
    document.getElementById('home-level-num').innerText = level;
    document.getElementById('home-xp-fill').style.width = `${(intoLevel / xpForNext) * 100}%`;
    document.getElementById('home-xp-current').innerText = `XP: ${intoLevel.toLocaleString()}`;
    document.getElementById('home-xp-next').innerText = `Next: ${xpForNext.toLocaleString()}`;
    const rk = getRankInfo(STATE.totalXP);
    document.getElementById('home-rank').innerText = rk.label;
    document.getElementById('home-rank-emblem').innerHTML = rankEmblemSVG(rk.tierIdx, rk.div);
    checkRankUp();

    const today = STATE.days[todayKey()] || { xp: 0, completedIds: [], sleep: null };
    document.getElementById('stat-xp').innerText = today.xp;
    document.getElementById('stat-streak').innerText = STATE.streakFreezeArmed ? `${STATE.currentStreak} ❄️` : `${STATE.currentStreak}`;
    const sleepMin = sleepMinutesOf(today);
    document.getElementById('stat-sleep').innerText = sleepMin != null ? formatMinutes(sleepMin) : '—';
    const questsOnly = today.completedIds.filter(id => !id.startsWith('task-')).length;
    document.getElementById('stat-quests').innerText = `${questsOnly}/${todaysQuests().length}`;
  }

  // ---------- Home category row → jump to Quests + pulse ----------
  function wireHomeCategoryRow() {
    document.querySelectorAll('.cat-item').forEach(btn => {
      btn.addEventListener('click', () => {
        haptic(6);
        const cat = btn.getAttribute('data-cat');
        goToView('quests');
        const ringBox = document.querySelector(`.qcat-dial[data-cat="${cat}"] .qcat-ring-box`);
        if (ringBox) {
          ringBox.classList.remove('pulse');
          void ringBox.offsetWidth;
          ringBox.classList.add('pulse');
          setTimeout(() => ringBox.classList.remove('pulse'), 350);
        }
      });
    });
  }

  /* ============ PROGRESS TAB (fully real, rebuilt every visit) ============ */
  function categoryWeekCompletions(catName, weeksAgo) {
    const end = new Date(); end.setDate(end.getDate() - weeksAgo * 7);
    const start = new Date(end); start.setDate(end.getDate() - 6);
    let count = 0;
    Object.entries(STATE.days).forEach(([key, day]) => {
      const d = new Date(key + 'T00:00:00');
      if (d >= start && d <= end) count += day.completedIds.filter(id => categoryForId(id) === catName).length;
    });
    return count;
  }

  function categoryBestStreak(catName) {
    const keys = getAllDayKeysSorted().filter(k => STATE.days[k].completedIds.some(id => categoryForId(id) === catName));
    if (keys.length === 0) return 0;
    let best = 1, cur = 1;
    for (let i = 1; i < keys.length; i++) {
      const diff = Math.round((new Date(keys[i] + 'T00:00:00') - new Date(keys[i-1] + 'T00:00:00')) / 86400000);
      if (diff === 1) { cur++; best = Math.max(best, cur); } else cur = 1;
    }
    return best;
  }

  function buildSnapshotReal() {
    const now = new Date();
    let possible = 0, completed = 0, xp = 0, minutes = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      possible += plannedCountForDow(d.getDay());
      const day = STATE.days[dateKeyFor(d)];
      if (day) { completed += day.completedIds.length; xp += day.xp; minutes += day.minutes; }
    }
    const score = possible > 0 ? Math.round((completed / possible) * 100) : 0;
    document.getElementById('snap-score').innerText = `${score}%`;
    document.getElementById('snap-xp').innerText = `+${xp.toLocaleString()} XP`;
    document.getElementById('snap-streak').innerText = `${STATE.currentStreak} Day${STATE.currentStreak === 1 ? '' : 's'}`;
    document.getElementById('snap-quests').innerText = `${completed}`;
    document.getElementById('snap-hours').innerText = `${(minutes / 60).toFixed(1)}h`;
  }

  function buildCalendarReal() {
    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    document.getElementById('cal-detail').classList.remove('show');
    const today = new Date();
    for (let i = 125; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const key = dateKeyFor(d);
      const day = STATE.days[key];
      const cell = document.createElement('div');
      cell.className = 'cal-cell';
      if (day && day.completedIds.length > 0) {
        cell.classList.add('has-data');
        const ratio = Math.min(1, day.completedIds.length / 8);
        const opacity = 0.35 + ratio * 0.55;
        cell.style.background = ratio > 0.66 ? `rgba(255,122,69,${opacity})` : ratio > 0.33 ? `rgba(240,54,124,${opacity})` : `rgba(155,93,229,${opacity})`;
        cell.addEventListener('click', () => showDayDetailReal(key, d, cell));
      }
      grid.appendChild(cell);
    }
    grid.parentElement.scrollLeft = grid.scrollWidth;
  }

  function showDayDetailReal(key, dateObj, cellEl) {
    document.querySelectorAll('.cal-cell.selected').forEach(el => el.classList.remove('selected'));
    cellEl.classList.add('selected');
    const day = STATE.days[key];
    document.getElementById('cal-detail').classList.add('show');
    document.getElementById('cal-detail-date').innerText = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    document.getElementById('cdi-xp').innerText = day.xp;
    document.getElementById('cdi-quests').innerText = day.completedIds.length;
    document.getElementById('cdi-hours').innerText = `${(day.minutes / 60).toFixed(1)}h`;
    const sleepMin = sleepMinutesOf(day);
    document.getElementById('cdi-sleep').innerText = sleepMin != null ? formatMinutes(sleepMin) : '—';
  }

  function generateXpSeriesReal(range) {
    const keys = getAllDayKeysSorted();
    const end = new Date();
    const start = new Date(end);
    if (range === 'all') {
      if (keys.length > 0) start.setTime(new Date(keys[0] + 'T00:00:00').getTime());
    } else {
      start.setDate(end.getDate() - (parseInt(range, 10) - 1));
    }
    const points = [];
    const cursor = new Date(start);
    while (cursor <= end) {
      const day = STATE.days[dateKeyFor(cursor)];
      points.push(day ? day.xp : 0);
      cursor.setDate(cursor.getDate() + 1);
    }
    return points.length ? points : [0];
  }

  function drawXpChart(points) {
    const w = 320, h = 140, pad = 8;
    const max = Math.max(...points), min = Math.min(...points);
    const step = points.length > 1 ? w / (points.length - 1) : 0;
    const scaleY = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
    let d = `M 0 ${scaleY(points[0]).toFixed(1)}`;
    points.forEach((p, i) => { if (i > 0) d += ` L ${(i * step).toFixed(1)} ${scaleY(p).toFixed(1)}`; });
    const linePath = document.getElementById('xp-line-path');
    const areaPath = document.getElementById('xp-area-path');
    linePath.setAttribute('d', d);
    areaPath.setAttribute('d', `${d} L ${points.length > 1 ? w : 0} ${h} L 0 ${h} Z`);

    const len = linePath.getTotalLength();
    linePath.style.transition = 'none';
    linePath.style.strokeDasharray = `${len}`;
    linePath.style.strokeDashoffset = `${len}`;
    linePath.getBoundingClientRect();
    linePath.style.transition = 'stroke-dashoffset 1s cubic-bezier(0.16,1,0.3,1)';
    linePath.style.strokeDashoffset = '0';

    const svg = document.getElementById('xp-chart-svg');
    svg.dataset.points = JSON.stringify(points);
  }

  function getActiveRangeValue() {
    const active = document.querySelector('.range-tab.active');
    return active ? active.dataset.range : '30';
  }

  function wireXpChartOnce() {
    document.querySelectorAll('.range-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.range-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        drawXpChart(generateXpSeriesReal(tab.dataset.range));
      });
    });
    const holder = document.getElementById('xp-chart-holder');
    const tooltip = document.getElementById('xp-tooltip');
    holder.addEventListener('click', (e) => {
      const svg = document.getElementById('xp-chart-svg');
      const points = JSON.parse(svg.dataset.points || '[]');
      if (!points.length) return;
      const rect = holder.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const idx = Math.max(0, Math.min(points.length - 1, Math.round(relX * (points.length - 1))));
      const xPct = points.length > 1 ? (idx / (points.length - 1)) * 100 : 50;
      tooltip.style.left = `${xPct}%`;
      tooltip.style.top = '0px';
      tooltip.innerHTML = `<span class="xt-xp">+${points[idx]} XP</span>`;
      tooltip.classList.add('show');
      clearTimeout(holder._tt);
      holder._tt = setTimeout(() => tooltip.classList.remove('show'), 1800);
    });
  }

  function selectDonutSegment(name, pct) {
    document.querySelectorAll('.donut-seg').forEach(seg => seg.classList.toggle('dim', seg.dataset.cat !== name));
    document.getElementById('donut-pct').innerText = `${pct}%`;
    document.getElementById('donut-lbl').innerText = name;
  }

  function buildDonutReal() {
    const svg = document.getElementById('donut-svg');
    svg.innerHTML = '';
    const legend = document.getElementById('donut-legend');
    legend.innerHTML = '';
    const total = CATEGORY_DEFS.reduce((s, c) => s + (STATE.categoryCompletions[c.name] || 0), 0);

    if (total === 0) {
      const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      track.setAttribute('cx', 66); track.setAttribute('cy', 66); track.setAttribute('r', 51);
      track.setAttribute('fill', 'none'); track.setAttribute('stroke', 'var(--surface-hi)'); track.setAttribute('stroke-width', '15');
      svg.appendChild(track);
      document.getElementById('donut-pct').innerText = '0';
      document.getElementById('donut-lbl').innerText = 'No quests yet';
      CATEGORY_DEFS.forEach(cat => {
        const row = document.createElement('div');
        row.className = 'dl-row';
        row.innerHTML = `<div class="dl-left"><span class="dl-dot" style="background:${cat.color};"></span>${cat.icon} ${cat.name}</div><span class="dl-val">0%</span>`;
        legend.appendChild(row);
      });
      return;
    }

    const r = 51, cx = 66, cy = 66, circumference = 2 * Math.PI * r;
    let offsetAcc = 0;
    CATEGORY_DEFS.forEach(cat => {
      const frac = (STATE.categoryCompletions[cat.name] || 0) / total;
      if (frac <= 0) return;
      const dash = frac * circumference;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', r);
      circle.setAttribute('stroke', cat.color);
      circle.classList.add('donut-seg');
      circle.style.strokeDasharray = `${dash} ${circumference - dash}`;
      circle.style.strokeDashoffset = `${-offsetAcc}`;
      circle.dataset.cat = cat.name;
      circle.addEventListener('click', () => selectDonutSegment(cat.name, Math.round(frac * 100)));
      svg.appendChild(circle);
      offsetAcc += dash;
    });
    document.getElementById('donut-pct').innerText = `${total}`;
    document.getElementById('donut-lbl').innerText = 'Total Quests';

    CATEGORY_DEFS.forEach(cat => {
      const count = STATE.categoryCompletions[cat.name] || 0;
      const pct = Math.round((count / total) * 100);
      const row = document.createElement('div');
      row.className = 'dl-row';
      row.innerHTML = `<div class="dl-left"><span class="dl-dot" style="background:${cat.color};"></span>${cat.icon} ${cat.name}</div><span class="dl-val">${count} · ${pct}%</span>`;
      row.addEventListener('click', () => selectDonutSegment(cat.name, pct));
      legend.appendChild(row);
    });
  }

  function buildCategoryCardsReal() {
    const list = document.getElementById('cat-progress-list');
    list.innerHTML = '';
    const totalDays = daysSinceCreation();
    CATEGORY_DEFS.forEach(cat => {
      const xp = STATE.categoryXP[cat.name] || 0;
      const completions = STATE.categoryCompletions[cat.name] || 0;
      const level = Math.floor(xp / 300) + 1;
      const activeDays = getAllDayKeysSorted().filter(k => STATE.days[k].completedIds.some(id => categoryForId(id) === cat.name)).length;
      const completion = totalDays > 0 ? Math.round((activeDays / totalDays) * 100) : 0;
      const streak = categoryBestStreak(cat.name);
      const thisWeek = categoryWeekCompletions(cat.name, 0);
      const lastWeek = categoryWeekCompletions(cat.name, 1);
      let growthHTML = '';
      if (lastWeek === 0 && thisWeek > 0) growthHTML = `<div class="cpc-growth up">New</div>`;
      else if (lastWeek > 0) {
        const pct = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
        growthHTML = `<div class="cpc-growth ${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '↑' : '↓'} ${Math.abs(pct)}%</div>`;
      }
      const card = document.createElement('div');
      card.className = 'cat-prog-card';
      card.innerHTML = `
        <div class="cpc-top">
          <div class="cpc-left">
            <div class="cpc-icon" style="background:${cat.color}22; color:${cat.color};">${cat.icon}</div>
            <div><div class="cpc-name">${cat.name}</div><div class="cpc-lvl">Level ${level} · ${xp.toLocaleString()} XP</div></div>
          </div>
          ${growthHTML}
        </div>
        <div class="cpc-bar-bg"><div class="cpc-bar-fill" data-w="${Math.min(100, completion)}"></div></div>
        <div class="cpc-meta"><span>${completion}% of days active</span><span>${completions} quests</span><span>🔥 ${streak}d best</span></div>
      `;
      list.appendChild(card);
    });
    requestAnimationFrame(() => document.querySelectorAll('.cpc-bar-fill').forEach(bar => { bar.style.width = `${bar.dataset.w}%`; }));
  }

  function buildRecordsReal() {
    const grid = document.getElementById('pr-grid');
    grid.innerHTML = '';
    const keys = getAllDayKeysSorted();
    const hasData = keys.length > 0;
    const highestXpDay = hasData ? Math.max(...keys.map(k => STATE.days[k].xp)) : 0;
    const mostQuestsDay = hasData ? Math.max(...keys.map(k => STATE.days[k].completedIds.length)) : 0;
    const longestDayMin = hasData ? Math.max(...keys.map(k => STATE.days[k].minutes)) : 0;
    let bestWeekXp = 0;
    keys.forEach(k => {
      const end = new Date(k + 'T00:00:00');
      const start = new Date(end); start.setDate(end.getDate() - 6);
      let sum = 0;
      keys.forEach(k2 => { const d2 = new Date(k2 + 'T00:00:00'); if (d2 >= start && d2 <= end) sum += STATE.days[k2].xp; });
      bestWeekXp = Math.max(bestWeekXp, sum);
    });
    const disciplinePct = STATE.totalXP > 0 ? Math.round((STATE.attributeXP.Discipline / STATE.totalXP) * 100) : 0;

    const records = [
      { icon: "🔥", val: STATE.longestStreak > 0 ? `${STATE.longestStreak} Days` : "—", lbl: "Longest Streak" },
      { icon: "⚡", val: highestXpDay > 0 ? `${highestXpDay} XP` : "—", lbl: "Highest XP Day" },
      { icon: "✅", val: mostQuestsDay > 0 ? `${mostQuestsDay}` : "—", lbl: "Most Quests in a Day" },
      { icon: "⏱️", val: longestDayMin > 0 ? `${longestDayMin} min` : "—", lbl: "Longest Day (minutes)" },
      { icon: "📈", val: bestWeekXp > 0 ? `${bestWeekXp.toLocaleString()} XP` : "—", lbl: "Best XP Week" },
      { icon: "🏀", val: (STATE.categoryCompletions.Basketball || 0) > 0 ? `${STATE.categoryCompletions.Basketball}` : "—", lbl: "Basketball Sessions" },
      { icon: "✝️", val: categoryBestStreak('Faith') > 0 ? `${categoryBestStreak('Faith')} Days` : "—", lbl: "Highest Faith Streak" },
      { icon: "🧠", val: disciplinePct > 0 ? `${disciplinePct}%` : "—", lbl: "Discipline Share of XP" }
    ];
    records.forEach(r => {
      const card = document.createElement('div');
      card.className = 'pr-card';
      card.innerHTML = `<div class="pr-icon">${r.icon}</div><div class="pr-val">${r.val}</div><div class="pr-lbl">${r.lbl}</div>`;
      grid.appendChild(card);
    });
  }

  function buildTrendsReal() {
    const scroll = document.getElementById('trend-scroll');
    scroll.innerHTML = '';
    if (daysSinceCreation() < 8 || STATE.totalCompletions === 0) {
      scroll.innerHTML = `<div class="empty-hint" style="padding:14px 4px; white-space:normal;">Trends unlock after your first couple weeks of activity — keep logging quests.</div>`;
      return;
    }
    let any = false;
    CATEGORY_DEFS.forEach(cat => {
      const thisWeek = categoryWeekCompletions(cat.name, 0);
      const lastWeek = categoryWeekCompletions(cat.name, 1);
      if (thisWeek === 0 && lastWeek === 0) return;
      any = true;
      let dir, pctLabel, note;
      if (lastWeek === 0) { dir = 'up'; pctLabel = 'New'; note = `${cat.name} activity is new this week.`; }
      else {
        const pct = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
        dir = pct >= 0 ? 'up' : 'down';
        pctLabel = `${pct >= 0 ? '+' : ''}${pct}%`;
        note = `${Math.abs(pct)}% ${dir === 'up' ? 'more' : 'fewer'} ${cat.name} quests than last week.`;
      }
      const card = document.createElement('div');
      card.className = 'trend-card';
      card.innerHTML = `
        <div class="trend-top"><div class="trend-name">${cat.name}</div><div class="trend-arrow ${dir}">${dir === 'up' ? '↑' : '↓'}</div></div>
        <div class="trend-pct" style="color:${dir === 'up' ? 'var(--success)' : '#FF5470'};">${pctLabel}</div>
        <div class="trend-insight">${note}</div>
      `;
      scroll.appendChild(card);
    });
    if (!any) scroll.innerHTML = `<div class="empty-hint" style="padding:14px 4px; white-space:normal;">No category activity yet this week or last.</div>`;
  }

  function buildMonthlyReviewReal() {
    const keys = getAllDayKeysSorted();
    const now = new Date();
    const thirtyAgo = new Date(now); thirtyAgo.setDate(now.getDate() - 29);
    const monthKeys = keys.filter(k => { const d = new Date(k + 'T00:00:00'); return d >= thirtyAgo && d <= now; });
    document.getElementById('review-month').innerText = `${now.toLocaleDateString('en-US', { month: 'long' })} Review`;

    if (monthKeys.length === 0) {
      ['review-grade','rv-avgxp','rv-avgsleep','rv-completion','rv-mostcat','rv-leastcat','rv-bestday'].forEach(id => document.getElementById(id).innerText = '—');
      return;
    }
    const totalXpMonth = monthKeys.reduce((s, k) => s + STATE.days[k].xp, 0);
    const avgXp = Math.round(totalXpMonth / 30);
    const sleepDays = monthKeys.filter(k => sleepMinutesOf(STATE.days[k]) != null);
    const avgSleepMinutes = sleepDays.length ? sleepDays.reduce((s, k) => s + sleepMinutesOf(STATE.days[k]), 0) / sleepDays.length : null;
    const avgSleep = avgSleepMinutes != null ? (avgSleepMinutes / 60).toFixed(1) : null;

    let possible = 0, completed = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      possible += plannedCountForDow(d.getDay());
      const day = STATE.days[dateKeyFor(d)];
      if (day) completed += day.completedIds.length;
    }
    const completionRate = possible > 0 ? Math.round((completed / possible) * 100) : 0;

    const catCounts = {}; CATEGORY_DEFS.forEach(c => catCounts[c.name] = 0);
    monthKeys.forEach(k => STATE.days[k].completedIds.forEach(id => { const c = categoryForId(id); if (c) catCounts[c]++; }));
    const sortedCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
    const mostCat = sortedCats[0][1] > 0 ? sortedCats[0][0] : '—';
    const leastCat = sortedCats[sortedCats.length - 1][1] === 0 ? '—' : sortedCats[sortedCats.length - 1][0];

    const dowXp = [0,0,0,0,0,0,0], dowCount = [0,0,0,0,0,0,0];
    monthKeys.forEach(k => { const d = new Date(k + 'T00:00:00'); dowXp[d.getDay()] += STATE.days[k].xp; dowCount[d.getDay()]++; });
    let bestDowIdx = 0, bestAvg = -1;
    for (let i = 0; i < 7; i++) { const avg = dowCount[i] ? dowXp[i] / dowCount[i] : 0; if (avg > bestAvg) { bestAvg = avg; bestDowIdx = i; } }
    const dowNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const bestDay = bestAvg > 0 ? dowNames[bestDowIdx] : '—';

    const grade = monthKeys.length >= 3 ? (completionRate >= 90 ? 'A+' : completionRate >= 80 ? 'A' : completionRate >= 70 ? 'B' : completionRate >= 50 ? 'C' : 'D') : '—';

    document.getElementById('review-grade').innerText = grade;
    document.getElementById('rv-avgxp').innerText = avgXp > 0 ? avgXp.toLocaleString() : '—';
    document.getElementById('rv-avgsleep').innerText = avgSleep ? `${avgSleep}h` : '—';
    document.getElementById('rv-completion').innerText = `${completionRate}%`;
    document.getElementById('rv-mostcat').innerText = mostCat;
    document.getElementById('rv-leastcat').innerText = leastCat;
    document.getElementById('rv-bestday').innerText = bestDay;
  }

  let yearCounterFrame = null;
  function animateYearCountersReal() {
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const keys = getAllDayKeysSorted().filter(k => new Date(k + 'T00:00:00') >= yearStart);
    const yearXp = keys.reduce((s, k) => s + STATE.days[k].xp, 0);
    const yearQuests = keys.reduce((s, k) => s + STATE.days[k].completedIds.length, 0);
    const yearMinutes = keys.reduce((s, k) => s + STATE.days[k].minutes, 0);
    const levelsGained = Math.max(0, getLevelInfo(STATE.totalXP).level - 1);
    const targets = { 'yr-xp': yearXp, 'yr-levels': levelsGained, 'yr-quests': yearQuests, 'yr-hours': Math.round(yearMinutes / 60) };
    Object.entries(targets).forEach(([id, target]) => {
      const el = document.getElementById(id);
      const duration = 1100;
      const startTime = performance.now();
      function tick(now2) {
        const p = Math.min(1, (now2 - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.innerText = Math.round(target * eased).toLocaleString();
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function buildTimelineReal() {
    const wrap = document.getElementById('timeline-wrap');
    wrap.innerHTML = '<div class="timeline-line"></div>';
    const items = [{ icon: "🚀", title: "Started the Journey", date: new Date(STATE.createdAt), xp: 0 }];
    STATE.unlockedAchievements.forEach(id => {
      const def = ACHIEVEMENT_DEFS.find(a => a.id === id);
      if (!def) return;
      const iso = STATE.achievementDates[id];
      items.push({ icon: def.icon, title: def.title, date: iso ? new Date(iso) : new Date(), xp: def.xp });
    });
    items.sort((a, b) => a.date - b.date);
    items.forEach(m => {
      const item = document.createElement('div');
      item.className = 'tl-item';
      item.innerHTML = `
        <div class="tl-icon milestone">${m.icon}</div>
        <div class="tl-card">
          <div class="tl-title">${m.title}</div>
          <div class="tl-date-row"><span class="tl-date">${m.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><span class="tl-xp">${m.xp ? `+${m.xp} XP` : ''}</span></div>
        </div>
      `;
      wrap.appendChild(item);
    });
  }

  function buildCoachReal() {
    const msg1 = document.getElementById('coach-msg-1');
    const msg2 = document.getElementById('coach-msg-2');
    if (STATE.totalCompletions === 0) {
      msg1.innerText = "You haven't logged a quest yet — complete your first one today to start building momentum.";
      msg2.innerText = "Your streak, XP history, and category breakdown will start filling in as soon as you do.";
      return;
    }
    if (STATE.currentStreak >= 7) msg1.innerText = `You're on a ${STATE.currentStreak}-day streak — that's real consistency. Keep the chain alive.`;
    else if (STATE.currentStreak > 0) msg1.innerText = `You're ${STATE.currentStreak} day${STATE.currentStreak === 1 ? '' : 's'} into your current streak. A few more days locks in the habit.`;
    else msg1.innerText = `Your streak reset — that's normal. Complete a quest today to start a new one.`;

    const sortedCats = Object.entries(STATE.categoryCompletions).sort((a, b) => b[1] - a[1]);
    msg2.innerText = sortedCats[0][1] > 0
      ? `${sortedCats[0][0]} is your most active category so far with ${sortedCats[0][1]} quests completed. Nice focus.`
      : `Keep logging quests across categories to see where you're strongest.`;
  }

  function buildSleepAnalyticsReal() {
    const keys = getAllDayKeysSorted();
    const now = new Date();
    const thirtyAgo = new Date(now); thirtyAgo.setDate(now.getDate() - 29);
    const recentKeys = keys.filter(k => { const d = new Date(k + 'T00:00:00'); return d >= thirtyAgo && d <= now; });
    const sleepEntries = recentKeys.map(k => ({ key: k, min: sleepMinutesOf(STATE.days[k]) })).filter(e => e.min != null);

    if (sleepEntries.length === 0) {
      document.getElementById('sleep-avg-30').innerText = '—';
      document.getElementById('sleep-best').innerText = '—';
      document.getElementById('sleep-logged-count').innerText = '0';
      document.getElementById('sleep-line-path').setAttribute('d', '');
      return;
    }
    const avgMin = sleepEntries.reduce((s, e) => s + e.min, 0) / sleepEntries.length;
    const bestMin = Math.max(...sleepEntries.map(e => e.min));
    document.getElementById('sleep-avg-30').innerText = formatMinutes(Math.round(avgMin));
    document.getElementById('sleep-best').innerText = formatMinutes(bestMin);
    document.getElementById('sleep-logged-count').innerText = `${sleepEntries.length}`;

    const w = 320, h = 100, pad = 6;
    const values = sleepEntries.map(e => e.min);
    const max = Math.max(...values), min = Math.min(...values);
    const step = values.length > 1 ? w / (values.length - 1) : 0;
    const scaleY = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
    let d = `M 0 ${scaleY(values[0]).toFixed(1)}`;
    values.forEach((v, i) => { if (i > 0) d += ` L ${(i * step).toFixed(1)} ${scaleY(v).toFixed(1)}`; });
    document.getElementById('sleep-line-path').setAttribute('d', d);
  }

  function renderProgress() {
    buildSnapshotReal();
    buildCalendarReal();
    buildSleepAnalyticsReal();
    drawXpChart(generateXpSeriesReal(getActiveRangeValue()));
    buildDonutReal();
    buildCategoryCardsReal();
    buildRecordsReal();
    buildTrendsReal();
    buildMonthlyReviewReal();
    animateYearCountersReal();
    buildTimelineReal();
    buildCoachReal();
  }

  /* ============ CHARACTER TAB (fully real, rebuilt every visit) ============ */
  function attributeLevelInfo(xp) { return { level: Math.floor(xp / 250) + 1, intoLevel: xp % 250, xpForNext: 250 }; }
  function attributeRank(level) {
    if (level < 3) return "Novice";
    if (level < 6) return "Developing";
    if (level < 10) return "Rising";
    if (level < 15) return "Elite Prospect";
    if (level < 22) return "Elite";
    return "Master";
  }

  function buildCharHeroReal() {
    const { level, intoLevel, xpForNext } = getLevelInfo(STATE.totalXP);
    document.getElementById('char-lvl-chip-inner').innerText = `LVL ${level}`;
    document.getElementById('char-xp-frac').innerText = `${intoLevel.toLocaleString()} / ${xpForNext.toLocaleString()} XP`;
    document.getElementById('char-xp-fill').style.width = `${(intoLevel / xpForNext) * 100}%`;
    document.getElementById('char-level-lbl').innerText = `Level ${level}`;
    document.getElementById('char-title').innerText = getCharacterTitle(level);
    document.getElementById('char-name').innerText = (STATE.profile && STATE.profile.name) || 'Player';

    const rk = getRankInfo(STATE.totalXP);
    document.getElementById('char-emblem-wrap').innerHTML = rankEmblemSVG(rk.tierIdx, rk.div);
    document.getElementById('char-rank-ring').style.setProperty('--rank-glow', rk.tier.glow);
    const nameEl = document.getElementById('char-rank-name');
    nameEl.innerText = rk.label;
    nameEl.style.color = rk.tier.gradient ? '' : rk.tier.c1;
    if (rk.tier.gradient) { nameEl.style.background = 'var(--accent-gradient)'; nameEl.style.webkitBackgroundClip = 'text'; nameEl.style.backgroundClip = 'text'; nameEl.style.color = 'transparent'; }
    document.getElementById('char-rank-motto').innerText = rk.tier.motto;
    if (rk.next) {
      document.getElementById('rank-next-lbl').innerHTML = `Next rank: <b>${rankLabel(rk.next)}</b>`;
      document.getElementById('rank-next-xp').innerText = `${rk.xpToNext.toLocaleString()} XP to go`;
    } else {
      document.getElementById('rank-next-lbl').innerHTML = `<b>Max rank reached</b>`;
      document.getElementById('rank-next-xp').innerText = '';
    }
    document.getElementById('rank-next-fill').style.width = `${rk.pct * 100}%`;

    // Ladder: one card per tier, showing where you stand.
    const ladder = document.getElementById('rank-ladder');
    ladder.innerHTML = RANK_TIERS.map((t, ti) => {
      const first = RANK_LADDER.find(r => r.tierIdx === ti);
      const state = ti < rk.tierIdx ? 'done' : ti === rk.tierIdx ? 'current' : 'locked';
      const stateLbl = state === 'done' ? '✓ Cleared' : state === 'current' ? (rk.div == null ? 'Current' : `Current · ${DIV_NUMERALS[rk.div]}`) : 'Locked';
      return `<div class="rank-ladder-card ${state}">
        ${rankEmblemSVG(ti, state === 'current' ? rk.div : null)}
        <div class="rl-name" style="color:${t.gradient ? 'var(--accent-2)' : t.c1}">${t.name}</div>
        <div class="rl-req">LVL ${first.minLevel}+</div>
        <div class="rl-state">${stateLbl}</div>
      </div>`;
    }).join('');
    requestAnimationFrame(() => {
      const cur = ladder.querySelector('.current');
      if (cur) ladder.scrollLeft = cur.offsetLeft - (ladder.clientWidth - cur.clientWidth) / 2;
    });
  }

  function buildBossReal() {
    const progress = Math.min(STATE.currentStreak, 30);
    const pct = Math.round((progress / 30) * 100);
    document.getElementById('boss-frac-days').innerText = `${progress} / 30 Days`;
    document.getElementById('boss-frac-pct').innerText = `${pct}%`;
    document.getElementById('boss-bar-fill').style.width = `${pct}%`;
    const remaining = 30 - progress;
    document.getElementById('boss-est').innerText = remaining > 0 ? `📅 Est. completion: ${remaining} day${remaining === 1 ? '' : 's'}` : '📅 Complete!';
    document.getElementById('boss-difficulty').innerText = `⚔️ Difficulty: ${bossDifficulty(STATE.currentStreak)}`;
  }

  /* ============ RADAR CHARTS ============
     One polygon corner per item, so the shape always matches however many
     attributes / skill trees exist. Values are fractional levels (level - 1 +
     progress), drawn on 5 rings scaled to the strongest item (min 5 levels). */
  const RADAR_SEL = {};
  function buildRadar(containerId, items, detailFor, emptyHint) {
    const el = document.getElementById(containerId);
    const n = items.length;
    const C = 180, R = 104, LR = 146;
    const maxV = Math.max(...items.map(it => it.value), 0);
    const steps = 5, scaleMax = Math.max(steps, Math.ceil(maxV / steps) * steps);
    const ang = i => (-90 + (360 / n) * i) * Math.PI / 180;
    const pt = (i, r) => [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))];
    const ring = r => items.map((_, i) => pt(i, r).map(v => v.toFixed(1)).join(',')).join(' ');
    const radiusFor = v => Math.max(R * 0.07, (v / scaleMax) * R);
    if (RADAR_SEL[containerId] == null || RADAR_SEL[containerId] >= n) {
      let best = 0; items.forEach((it, i) => { if (it.value > items[best].value) best = i; }); RADAR_SEL[containerId] = best;
    }
    const sel = RADAR_SEL[containerId];
    const gid = `rg-${containerId}`;
    const shape = items.map((it, i) => pt(i, radiusFor(it.value)).map(v => v.toFixed(1)).join(',')).join(' ');
    let svg = `<svg class="radar-svg" viewBox="0 0 360 360" aria-hidden="true">
      <defs>
        <linearGradient id="${gid}-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9B5DE5" stop-opacity="0.55"/><stop offset="0.55" stop-color="#F0367C" stop-opacity="0.45"/><stop offset="1" stop-color="#FF7A45" stop-opacity="0.5"/></linearGradient>
        <linearGradient id="${gid}-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C59BFF"/><stop offset="0.55" stop-color="#FF5FA2"/><stop offset="1" stop-color="#FFA36B"/></linearGradient>
      </defs>`;
    for (let k = 1; k <= steps; k++) svg += `<polygon class="radar-ring ${k === steps ? 'outer' : ''}" points="${ring(R * k / steps)}"/>`;
    items.forEach((_, i) => { const [x, y] = pt(i, R); svg += `<line class="radar-spoke ${i === sel ? 'sel' : ''}" x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
    svg += `<g class="radar-shape"><polygon class="radar-glow" points="${shape}" stroke="url(#${gid}-s)"/><polygon class="radar-area" points="${shape}" fill="url(#${gid}-f)" stroke="url(#${gid}-s)"/>`;
    items.forEach((it, i) => {
      const [x, y] = pt(i, radiusFor(it.value));
      svg += `<circle class="radar-dot ${i === sel ? 'sel' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === sel ? 5.5 : 4}" fill="${it.color}"/>`;
    });
    svg += `</g></svg>`;
    const labels = items.map((it, i) => {
      const [x, y] = pt(i, LR);
      return `<button class="radar-lbl ${i === sel ? 'sel' : ''}" type="button" data-radar="${containerId}" data-idx="${i}"
        style="left:clamp(34px, ${(x / 3.6).toFixed(2)}%, calc(100% - 34px)); top:${(y / 3.6).toFixed(2)}%;"
        aria-pressed="${i === sel}" aria-label="${escapeHtml(it.name)}, level ${it.level}">
        <span class="rl-ico">${it.icon}</span><span class="rl-nm">${escapeHtml(it.name)}</span><span class="rl-lv">Lv ${it.level}</span></button>`;
    }).join('');
    const allZero = items.every(it => it.value === 0);
    const list = items.map(it => `<div class="radar-row"><span style="width:20px;text-align:center;">${it.icon}</span><span style="width:104px;">${escapeHtml(it.name)}</span>
      <div class="rr-bar"><div style="width:${Math.min(100, (it.value / scaleMax) * 100).toFixed(1)}%"></div></div><span class="rr-v">Lv ${it.level}</span></div>`).join('');
    const asList = el.classList.contains('as-list');
    el.innerHTML = `<div class="radar-wrap" role="img" aria-label="${escapeHtml(items.map(it => `${it.name} level ${it.level}`).join(', '))}">${svg}${labels}</div>
      ${allZero ? `<div class="radar-empty">${escapeHtml(emptyHint)}</div>` : ''}
      <div class="radar-detail">${detailFor(items[sel])}</div>
      <div class="radar-list">${list}</div>`;
    el.classList.toggle('as-list', asList);
    el.querySelectorAll('.radar-lbl').forEach(btn => btn.addEventListener('click', () => {
      haptic(6);
      RADAR_SEL[containerId] = Number(btn.dataset.idx);
      buildRadar(containerId, items, detailFor, emptyHint);
      el.querySelector('.radar-shape').style.animation = 'none'; // don't regrow on selection
    }));
  }

  function radarDetail(it, extraHTML) {
    return `<div class="rd-top"><div class="rd-ico" style="background:${it.color}22; color:${it.color};">${it.icon}</div>
      <div><div class="rd-name">${escapeHtml(it.name)}</div><div class="rd-sub">${escapeHtml(it.sub)}</div></div>
      <div class="rd-lvl">${it.level}<small>Level</small></div></div>
      <div class="rd-bar"><div style="width:${it.pct}%"></div></div>
      <div class="rd-barlbl"><span>${escapeHtml(it.progressLabel)}</span><span>${escapeHtml(it.nextLabel)}</span></div>${extraHTML || ''}`;
  }

  function buildAttributesReal() {
    const items = ATTRIBUTE_DEFS.map(a => {
      const xp = STATE.attributeXP[a.name] || 0;
      const { level, intoLevel, xpForNext } = attributeLevelInfo(xp);
      return { ...a, xp, level, value: (level - 1) + intoLevel / xpForNext, pct: Math.round((intoLevel / xpForNext) * 100),
        sub: `${attributeRank(level)} · ${xp.toLocaleString()} XP total`, progressLabel: `${intoLevel} / ${xpForNext} XP`, nextLabel: `Lv ${level + 1}` };
    });
    buildRadar('attr-radar', items, it => radarDetail(it, `
      <div class="rd-desc">${escapeHtml(it.desc)}</div>
      <div class="attr-sub-block"><div class="attr-sub-lbl">How XP is earned</div><div class="attr-sub-val">${escapeHtml(it.earnedBy)}</div></div>
      <div class="rd-tags">${it.suggested.map(t => `<span class="attr-tag">${escapeHtml(t)}</span>`).join('')}</div>`),
      'Complete quests to grow your attributes — the shape fills out as you level up.');
  }

  function buildBuffsReal() {
    const today = STATE.days[todayKey()] || { completedIds: [], sleep: null };
    const buffs = [];
    if (STATE.currentStreak >= 7) buffs.push({ icon: "🔥", title: `${STATE.currentStreak} Day Streak`, sub: "Discipline momentum active" });
    const todaySleepMin = sleepMinutesOf(today);
    if (todaySleepMin != null && todaySleepMin >= 420) buffs.push({ icon: "⚡", title: "Energy Boost", sub: "7h+ sleep logged" });
    if (today.completedIds.some(id => categoryForId(id) === 'Basketball')) buffs.push({ icon: "🏀", title: "Training Momentum", sub: "Basketball completed today" });
    if (today.completedIds.some(id => categoryForId(id) === 'Faith')) buffs.push({ icon: "✝️", title: "Faith Streak", sub: "Devotion completed today" });
    if (today.completedIds.some(id => taskNameForId(id) === 'Stretch')) buffs.push({ icon: "💪", title: "Recovery", sub: "Stretch completed today" });

    const scroll = document.getElementById('buff-scroll');
    if (buffs.length === 0) scroll.innerHTML = `<div class="empty-hint" style="padding:14px 4px; white-space:normal;">Complete quests today to start earning buffs.</div>`;
    else { scroll.innerHTML = ''; buffs.forEach(b => { const c = document.createElement('div'); c.className = 'buff-card'; c.innerHTML = `<div class="buff-icon">${b.icon}</div><div class="buff-title">${b.title}</div><div class="buff-sub">${b.sub}</div>`; scroll.appendChild(c); }); }

    const debuffs = [];
    if (sleepMinutesOf(today) == null) debuffs.push({ icon: "😴", title: "Sleep Not Logged", sub: "No sleep data for today yet.", rec: "Tap the Sleep card on Home to log it." });
    if (!today.completedIds || today.completedIds.length === 0) debuffs.push({ icon: "⏳", title: "No Quests Yet Today", sub: "Nothing logged so far today.", rec: "Head to Quests and knock one out." });

    const dScroll = document.getElementById('debuff-scroll');
    if (debuffs.length === 0) dScroll.innerHTML = `<div class="empty-hint" style="padding:14px 4px;">No active debuffs — clean sheet today.</div>`;
    else { dScroll.innerHTML = ''; debuffs.forEach(d => { const c = document.createElement('div'); c.className = 'buff-card debuff'; c.innerHTML = `<div class="buff-icon">${d.icon}</div><div class="buff-title">${d.title}</div><div class="buff-sub">${d.sub}</div><div class="buff-rec">${d.rec}</div>`; dScroll.appendChild(c); }); }
  }

  const TREE_HINTS = {
    "Basketball": "Grows with every Basketball quest.", "Faith": "Grows with every Faith quest.", "Business": "Grows with every Business quest.",
    "Coding": "Grows when you complete Work On App.", "Fitness": "Grows with every Fitness quest.",
    "Music": "Grows when you complete Practice Instrument.", "Personal Growth": "Grows when you complete Journal."
  };
  function buildSkillTreesReal() {
    const items = SKILL_TREE_DEFS.map(t => {
      const count = STATE.treeCompletions[t.name] || 0;
      const level = Math.floor(count / 5) + 1;
      return { ...t, level, value: count / 5, pct: Math.round(((count % 5) / 5) * 100),
        sub: `${count} completion${count === 1 ? '' : 's'}`, progressLabel: `${count % 5} / 5 to next level`, nextLabel: `Lv ${level + 1}` };
    });
    buildRadar('tree-radar', items, it => radarDetail(it, `<div class="rd-desc">${escapeHtml(TREE_HINTS[it.name] || '')} Every 5 completions is a new level.</div>`),
      'Complete quests to grow your skill trees.');
  }

  function buildAchievementsReal() {
    const scroll = document.getElementById('achv-scroll');
    scroll.innerHTML = '';
    ACHIEVEMENT_DEFS.forEach(a => {
      const unlocked = STATE.unlockedAchievements.includes(a.id);
      const iso = STATE.achievementDates[a.id];
      const card = document.createElement('div');
      card.className = 'achv-card';
      card.innerHTML = `
        <div class="achv-art" style="${unlocked ? '' : 'background:var(--surface-hi); opacity:0.5;'}">${unlocked ? a.icon : '🔒'}</div>
        <div class="achv-title">${a.title}</div>
        <div class="achv-date">${unlocked && iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Locked'}</div>
        ${unlocked ? `<div class="achv-xp">+${a.xp} XP</div>` : ''}
      `;
      scroll.appendChild(card);
    });
  }

  function activateStreakFreeze() {
    if (STATE.streakFreezes <= 0 || STATE.streakFreezeArmed) return;
    showConfirm({
      icon: '🎟️', title: 'Activate Streak Freeze?', message: 'Your next missed day will not break your streak.',
      confirmLabel: 'Activate',
      onConfirm: () => {
        STATE.streakFreezes -= 1;
        STATE.streakFreezeArmed = true;
        saveState();
        renderItems();
        updateHomeStats();
      }
    });
  }

  function buildItemsReal() {
    const list = document.getElementById('item-list');
    list.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'item-card';
    const armed = STATE.streakFreezeArmed;
    const owned = STATE.streakFreezes || 0;
    card.innerHTML = `
      <div class="item-icon">🎟️</div>
      <div class="item-body">
        <div class="item-name">Streak Freeze</div>
        <div class="item-owned">Owned: ${owned}${armed ? '' : ' · Protects your streak from one missed day'}</div>
        ${armed ? `<div class="item-armed-badge">❄️ Armed — active for your next missed day</div>` : ''}
      </div>
      <button class="item-activate-btn" id="activate-freeze-btn" ${(owned <= 0 || armed) ? 'disabled' : ''}>${armed ? 'Armed' : 'Activate'}</button>
    `;
    list.appendChild(card);
    const btn = document.getElementById('activate-freeze-btn');
    if (btn && owned > 0 && !armed) btn.addEventListener('click', activateStreakFreeze);
  }
  function renderItems() { buildItemsReal(); }

  function renderCharacter() {
    buildCharHeroReal();
    buildBossReal();
    buildAttributesReal();
    buildBuffsReal();
    buildSkillTreesReal();
    renderItems();
    buildAchievementsReal();
  }

  /* ============ SETTINGS ============ */
  function applySettingsTogglesToDOM() {
    document.querySelectorAll('.toggle[data-setting]').forEach(t => {
      const key = t.dataset.setting;
      t.classList.toggle('on', !!STATE.settingsToggles[key]);
    });
  }

  function wireSettings() {
    applySettingsTogglesToDOM();
    document.querySelectorAll('.toggle[data-setting]').forEach(t => {
      t.addEventListener('click', () => {
        t.classList.toggle('on');
        STATE.settingsToggles[t.dataset.setting] = t.classList.contains('on');
        saveState();
        haptic(8);
      });
    });

    document.getElementById('export-btn').addEventListener('click', () => exportBackup(`Arc365_Backup_${todayKey()}.json`));

    document.getElementById('reset-btn').addEventListener('click', () => {
      showConfirm({
        icon: '⚠️', title: 'Reset your account?', message: "This permanently deletes all your XP, streaks, quest history, and achievements. This can't be undone.",
        confirmLabel: 'Reset Everything', danger: true,
        onConfirm: () => { localStorage.removeItem(STORAGE_KEY); location.reload(); }
      });
    });

    document.getElementById('restore-btn').addEventListener('click', () => document.getElementById('import-file-input').click());
    document.getElementById('import-file-input').addEventListener('change', handleImportFileSelected);
    document.getElementById('import-cancel-btn').addEventListener('click', closeImportModal);
    document.getElementById('import-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'import-modal-backdrop') closeImportModal(); });
    document.getElementById('import-confirm-btn').addEventListener('click', confirmImport);
  }

  /* ============ JSON BACKUP & RESTORE ============ */
  function exportBackup(filename) {
    const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function isValidBackupShape(obj) {
    return obj && typeof obj === 'object'
      && typeof obj.totalXP === 'number'
      && typeof obj.days === 'object'
      && typeof obj.createdAt === 'string';
  }

  let pendingImportData = null;

  function handleImportFileSelected(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES || !/\.json$/i.test(file.name)) {
      pendingImportData = null;
      document.getElementById('import-preview-body').style.display = 'none';
      document.getElementById('import-error-body').style.display = 'block';
      document.getElementById('import-confirm-btn').setAttribute('disabled', 'disabled');
      document.getElementById('import-modal-backdrop').classList.add('open');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      let parsed = null;
      try { parsed = JSON.parse(evt.target.result); } catch (err) { parsed = null; }
      if (!isValidBackupShape(parsed)) {
        pendingImportData = null;
        document.getElementById('import-preview-body').style.display = 'none';
        document.getElementById('import-error-body').style.display = 'block';
        document.getElementById('import-confirm-btn').setAttribute('disabled', 'disabled');
      } else {
        pendingImportData = sanitizeState(parsed);
        parsed = pendingImportData;
        document.getElementById('import-preview-body').style.display = 'block';
        document.getElementById('import-error-body').style.display = 'none';
        document.getElementById('import-confirm-btn').removeAttribute('disabled');
        const lvl = getLevelInfo(parsed.totalXP).level;
        document.getElementById('import-level').innerText = lvl;
        document.getElementById('import-xp').innerText = parsed.totalXP.toLocaleString();
        document.getElementById('import-streak').innerText = parsed.currentStreak || 0;
        const lastDates = Object.keys(parsed.days || {}).sort();
        const lastDate = lastDates.length ? lastDates[lastDates.length - 1] : parsed.createdAt.slice(0, 10);
        document.getElementById('import-date').innerText = new Date(lastDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
      document.getElementById('import-modal-backdrop').classList.add('open');
    };
    reader.readAsText(file);
  }

  function closeImportModal() {
    document.getElementById('import-modal-backdrop').classList.remove('open');
    document.getElementById('import-file-input').value = '';
    pendingImportData = null;
  }

  function confirmImport() {
    if (!pendingImportData) return;
    exportBackup('Current_Backup.json'); // safety net before overwriting anything
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pendingImportData));
    location.reload();
  }


  /* ============ NAV ============ */
  // Heavy tabs (Data, Char) are rebuilt only when progress actually changed since
  // they were last drawn, and always *before* they're shown, so the slide-in
  // animation never has to compete with a full re-render.
  var STATE_REV = 0; // var: saveState() may run before this line during boot
  var renderedRev = { progress: -1, character: -1 };
  const NAV_ORDER = ['home', 'quests', 'character', 'progress', 'settings'];
  var currentView = 'home';
  let busyTimer = null;
  function markBusy(ms) {
    document.body.classList.add('busy');
    clearTimeout(busyTimer);
    busyTimer = setTimeout(() => document.body.classList.remove('busy'), ms);
  }

  // Pre-build the heavy tabs during idle time so opening them is instant.
  var prerenderPending = false;
  function schedulePrerender() {
    if (prerenderPending) return;
    prerenderPending = true;
    const idle = window.requestIdleCallback || (cb => setTimeout(() => cb({ timeRemaining: () => 8 }), 300));
    const step = () => idle(() => {
      if (currentView !== 'character' && renderedRev.character !== STATE_REV) { renderCharacter(); renderedRev.character = STATE_REV; return step(); }
      if (currentView !== 'progress' && renderedRev.progress !== STATE_REV) { renderProgress(); renderedRev.progress = STATE_REV; return step(); }
      prerenderPending = false;
    }, { timeout: 2000 });
    setTimeout(step, 600); // let the current interaction finish first
  }

  /* ============ SWIPE BETWEEN TABS ============
     Horizontal swipes on a page move to the neighbouring tab. The page follows the
     finger a little for feedback (via the `translate` property, which doesn't fight
     the CSS slide-in animation on `transform`). Ignored when a sheet/overlay is open,
     inside anything that scrolls sideways, in form fields, and within the screen-edge
     strips Android uses for its Back gesture. */
  function wireSwipeNav() {
    const EDGE = 24, LOCK = 10, DIST = 70, FLICK_DIST = 35, FLICK_V = 0.45;
    let sx = 0, sy = 0, st = 0, dx = 0, axis = null, view = null;

    const blocked = (target) => {
      if (document.querySelector('.modal-backdrop.open, #onboarding.open, #rankup-overlay.open')) return true;
      for (let el = target; el && el !== document.body; el = el.parentElement) {
        if (el.matches('input, textarea, select, [data-noswipe]')) return true;
        if (el.classList.contains('view')) break;
        if (el.scrollWidth > el.clientWidth + 2) {
          const ox = getComputedStyle(el).overflowX;
          if (ox === 'auto' || ox === 'scroll') return true;   // a sideways-scrolling row
        }
      }
      return false;
    };
    const reset = (animate) => {
      if (!view) return;
      const v = view;
      v.style.transition = animate ? 'translate 0.28s cubic-bezier(.22,1,.36,1), opacity 0.28s ease' : '';
      v.style.translate = ''; v.style.opacity = '';
      if (animate) setTimeout(() => { v.style.transition = ''; }, 300);
      view = null; axis = null;
    };

    document.querySelectorAll('.view').forEach(v => {
      v.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || !v.classList.contains('active')) return;
        const t = e.touches[0];
        if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE || blocked(e.target)) { view = null; return; }
        sx = t.clientX; sy = t.clientY; st = performance.now(); dx = 0; axis = null; view = v;
      }, { passive: true });

      v.addEventListener('touchmove', (e) => {
        if (!view || axis === 'y') return;
        const t = e.touches[0];
        dx = t.clientX - sx; const dy = t.clientY - sy;
        if (!axis) {
          if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return;
          axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
          if (axis === 'y') { view = null; return; }
          markBusy(600);
        }
        const i = NAV_ORDER.indexOf(currentView);
        const atEnd = (dx > 0 && i === 0) || (dx < 0 && i === NAV_ORDER.length - 1);
        const shift = dx * (atEnd ? 0.12 : 0.32);                       // rubber-band at the first/last tab
        view.style.translate = `${shift}px 0`;
        view.style.opacity = String(1 - Math.min(Math.abs(shift) / 400, 0.25));
      }, { passive: true });

      const end = () => {
        if (!view || axis !== 'x') { view = null; axis = null; return; }
        const v = view;
        const dt = Math.max(1, performance.now() - st);
        const go = Math.abs(dx) > DIST || (Math.abs(dx) > FLICK_DIST && Math.abs(dx) / dt > FLICK_V);
        const i = NAV_ORDER.indexOf(currentView);
        const target = NAV_ORDER[i + (dx < 0 ? 1 : -1)];
        if (go && target) {
          v.style.transition = ''; v.style.translate = ''; v.style.opacity = '';
          view = null; axis = null;
          goToView(target);
        } else reset(true);
      };
      v.addEventListener('touchend', end, { passive: true });
      v.addEventListener('touchcancel', () => reset(true), { passive: true });
    });
  }

  function goToView(name) {
    const btn = document.querySelector(`.nav-item[data-target="${name}"]`);
    if (btn && name !== currentView) btn.click();
  }

  function wireNav() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetBtn = e.currentTarget;
        const targetView = targetBtn.getAttribute('data-target');
        if (targetView === currentView) {               // tap active tab again → scroll to top
          document.getElementById(`view-${targetView}`).scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        haptic(6);
        markBusy(450);
        if (targetView === 'progress' && renderedRev.progress !== STATE_REV) { renderProgress(); renderedRev.progress = STATE_REV; }
        if (targetView === 'character' && renderedRev.character !== STATE_REV) { renderCharacter(); renderedRev.character = STATE_REV; }

        const dir = NAV_ORDER.indexOf(targetView) > NAV_ORDER.indexOf(currentView) ? 'from-right' : 'from-left';
        document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b === targetBtn));
        const prev = document.getElementById(`view-${currentView}`);
        const next = document.getElementById(`view-${targetView}`);
        prev.classList.remove('active', 'from-right', 'from-left');
        next.classList.remove('from-right', 'from-left');
        next.classList.add('active', dir);
        if (currentView === 'quests' && viewOffset !== 0) setViewOffset(0); // always come back to today
        currentView = targetView;
        syncTimerUI();
      });
    });
    // Pause the drifting background while scrolling, so the dock's blur stays cheap.
    document.querySelectorAll('.view').forEach(v => v.addEventListener('scroll', () => markBusy(220), { passive: true }));
  }

  /* =========================================================================
     CLOUD SYNC (optional Google sign-in via Supabase Auth)
     Security model:
       • The browser only ever holds the PUBLIC anon key (config.js). It cannot
         bypass row-level security; the service-role key never ships to clients.
       • Postgres RLS (supabase/migrations) is what actually protects data: a
         signed-in user can read/write only the single row whose user_id equals
         their verified JWT subject. The client never chooses whose row it is.
       • Server-side checks also cap payload size, type, and write frequency.
       • Sign-in uses the OAuth PKCE flow; sessions are short-lived JWTs that
         refresh automatically and can be revoked from the Supabase dashboard.
  ========================================================================= */
  const SYNC_KEY = 'lifeos.sync.v1';
  const CLOUD = { client: null, user: null, pushTimer: null, pushing: false, dirty: false, ready: false };

  function cloudConfigured() {
    const c = window.ARC365_CONFIG || {};
    return !!(c.supabaseUrl && c.supabaseAnonKey && window.supabase && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.supabaseUrl));
  }
  function readSyncMarker() { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } }
  function writeSyncMarker(m) { try { localStorage.setItem(SYNC_KEY, JSON.stringify(m)); } catch (e) {} }

  function setSyncStatus(text, kind) {
    const el = document.getElementById('account-sync-status');
    if (el) el.innerHTML = `<span class="sync-dot ${kind || ''}"></span>${escapeHtml(text)}`;
  }

  function renderAccount() {
    const out = document.getElementById('account-signed-out');
    const inn = document.getElementById('account-signed-in');
    const unc = document.getElementById('account-unconfigured');
    if (!cloudConfigured()) { out.style.display = 'none'; inn.style.display = 'none'; unc.style.display = 'block'; return; }
    unc.style.display = 'none';
    if (CLOUD.user) {
      out.style.display = 'none'; inn.style.display = 'block';
      const email = CLOUD.user.email || 'Signed in';
      document.getElementById('account-email').innerText = email;
      document.getElementById('account-avatar').innerText = email.charAt(0).toUpperCase();
    } else { out.style.display = 'block'; inn.style.display = 'none'; }
  }

  // Called by saveState(): mark local data as changed and push after a short pause.
  function scheduleCloudPush() {
    if (!CLOUD.user || !CLOUD.ready) return;
    CLOUD.dirty = true;
    const m = readSyncMarker(); m.dirty = true; writeSyncMarker(m);
    setSyncStatus('Changes pending…', 'pending');
    clearTimeout(CLOUD.pushTimer);
    CLOUD.pushTimer = setTimeout(pushToCloud, 4000);
  }

  async function pushToCloud() {
    if (!CLOUD.user || CLOUD.pushing) return;
    CLOUD.pushing = true;
    try {
      // user_id comes from the verified session; RLS rejects any other value server-side anyway.
      const { data, error } = await CLOUD.client.from('user_state')
        .upsert({ user_id: CLOUD.user.id, data: STATE, client_version: STATE.appVersion }, { onConflict: 'user_id' })
        .select('updated_at').single();
      if (error) throw error;
      CLOUD.dirty = false;
      writeSyncMarker({ userId: CLOUD.user.id, cloudUpdatedAt: data.updated_at, dirty: false });
      setSyncStatus(`Synced ${new Date(data.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    } catch (err) {
      logClientError('cloud-push', err);
      setSyncStatus("Couldn't sync — will retry", 'error');
      clearTimeout(CLOUD.pushTimer);
      CLOUD.pushTimer = setTimeout(pushToCloud, 30000);
    } finally { CLOUD.pushing = false; }
  }

  function applyCloudState(row) {
    const clean = sanitizeState(row.data);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch (e) {}
    writeSyncMarker({ userId: CLOUD.user.id, cloudUpdatedAt: row.updated_at, dirty: false });
    location.reload();
  }

  function localHasProgress() { return STATE.totalXP > 0 || Object.keys(STATE.days).length > 0 || STATE.tasks.length > 0; }

  // Decide which copy wins when a user signs in or the app opens signed in.
  async function reconcileWithCloud() {
    setSyncStatus('Checking cloud…', 'pending');
    const { data: row, error } = await CLOUD.client.from('user_state').select('data, updated_at').eq('user_id', CLOUD.user.id).maybeSingle();
    if (error) { logClientError('cloud-pull', error); setSyncStatus("Couldn't reach the cloud", 'error'); CLOUD.ready = true; return; }
    const marker = readSyncMarker();
    const sameUser = marker.userId === CLOUD.user.id;
    CLOUD.ready = true;

    if (!row) { await pushToCloud(); return; }                                // first time: upload this device
    if (sameUser && marker.cloudUpdatedAt === row.updated_at) {               // cloud unchanged since our last sync
      if (marker.dirty) await pushToCloud(); else setSyncStatus('Synced');
      return;
    }
    if (!localHasProgress() || (sameUser && !marker.dirty)) { applyCloudState(row); return; } // nothing local to lose

    const cloudLvl = getLevelInfo(cleanInt(row.data && row.data.totalXP)).level;
    const localLvl = getLevelInfo(STATE.totalXP).level;
    showConfirm({
      icon: '☁️', title: 'Which progress should we keep?',
      message: `Cloud copy: Level ${cloudLvl}, saved ${new Date(row.updated_at).toLocaleString()}.\nThis device: Level ${localLvl}.\n\nThe one you don't pick will be replaced. A backup file of this device is saved first.`,
      confirmLabel: 'Use cloud copy', cancelLabel: 'Keep this device',
      onConfirm: () => { exportBackup(`Arc365_Device_Backup_${todayKey()}.json`); applyCloudState(row); },
      onCancel: () => { pushToCloud(); }
    });
  }

  async function initCloud() {
    renderAccount();
    if (!cloudConfigured()) return;
    const cfg = window.ARC365_CONFIG;
    CLOUD.client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    CLOUD.client.auth.onAuthStateChange((event, session) => {
      const prev = CLOUD.user && CLOUD.user.id;
      CLOUD.user = session ? session.user : null;
      renderAccount();
      renderReminders();
      if (CLOUD.user && !STATE.profile.name) {
        const gn = googleFirstName();
        const obName = document.getElementById('ob-name');
        if (gn && obName && !obName.value) obName.value = gn;
      }
      if (CLOUD.user && CLOUD.user.id !== prev) {
        // Strip the one-time OAuth ?code= from the address bar after sign-in.
        if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
        setTimeout(() => reconcileWithCloud(), 0);
        setTimeout(() => syncRemindersFromCloud(), 400);
      }
      if (!CLOUD.user) CLOUD.ready = false;
    });

    document.getElementById('google-signin-btn').addEventListener('click', async (e) => {
      haptic(10);
      e.currentTarget.disabled = true;
      // Return to the folder URL (e.g. https://vicky2stickyy.github.io/summergrind/), which must match
      // Supabase → Authentication → URL Configuration exactly, whether the app was opened via / or /index.html.
      const { error } = await CLOUD.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href } });
      if (error) { e.currentTarget.disabled = false; logClientError('signin', error); showConfirm({ icon: '⚠️', title: "Couldn't start sign-in", message: 'Please try again in a moment.', hideCancel: true, confirmLabel: 'OK' }); }
    });
    document.getElementById('sync-now-btn').addEventListener('click', () => { haptic(8); reconcileWithCloud(); });
    document.getElementById('signout-btn').addEventListener('click', () => {
      showConfirm({ icon: '👋', title: 'Sign out?', message: 'Your progress stays on this device. Sign back in any time to sync again.', confirmLabel: 'Sign out',
        onConfirm: async () => { if (CLOUD.dirty) await pushToCloud(); await removePushSubscription(); NOTIFY.enabled = false; storeNotifyPrefs(); await CLOUD.client.auth.signOut(); writeSyncMarker({}); renderAccount(); renderReminders(); } });
    });
    document.getElementById('delete-cloud-btn').addEventListener('click', () => {
      showConfirm({ icon: '🗑️', title: 'Delete cloud data?', danger: true, confirmLabel: 'Delete',
        message: 'This removes your synced progress from the cloud and signs you out. Progress on this device is kept.',
        onConfirm: async () => {
          const { error } = await CLOUD.client.from('user_state').delete().eq('user_id', CLOUD.user.id);
          if (error) { logClientError('cloud-delete', error); setSyncStatus("Couldn't delete — try again", 'error'); return; }
          await removePushSubscription();
          await CLOUD.client.from('scheduled_pushes').delete().eq('user_id', CLOUD.user.id);
          await CLOUD.client.from('notification_prefs').delete().eq('user_id', CLOUD.user.id);
          NOTIFY = { ...DEFAULT_PREFS }; storeNotifyPrefs();
          await CLOUD.client.auth.signOut(); writeSyncMarker({}); renderAccount(); renderReminders();
        } });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && CLOUD.dirty) pushToCloud(); });
  }

  /* ============ ERROR HANDLING ============
     Users see a short, friendly message; details stay in the developer console
     (and can be forwarded to a private error tracker later — see SECURITY.md).
     Tokens/emails are redacted before anything is logged. */
  function redact(str) {
    return String(str || '')
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[jwt]')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
      .replace(/([?&](code|access_token|refresh_token)=)[^&\s]+/g, '$1[redacted]');
  }
  function logClientError(where, err) {
    try { console.warn(`[Arc365:${where}]`, redact(err && (err.message || err))); } catch (e) {}
  }
  // App left open past midnight: roll the board over to the new day when it comes back.
  let lastSeenDay = todayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || todayKey() === lastSeenDay) return;
    lastSeenDay = todayKey();
    recomputeStreak(); setViewOffset(0); updateGreeting(); updateHomeStats(); STATE_REV++;
  });

  window.addEventListener('error', (e) => logClientError('uncaught', e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => logClientError('promise', e.reason));

  /* =========================================================================
     OFFLINE + UPDATES + INSTALL
     The service worker keeps a full copy of the app so it opens with no signal.
     When a new version is published, it downloads quietly and the user gets an
     "Update" banner instead of needing to close/reopen the app.
  ========================================================================= */
  function initOfflineSupport() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return; reloading = true; location.reload();
    });
    const offerUpdate = (worker) => {
      const toast = document.getElementById('update-toast');
      toast.classList.add('show');
      document.getElementById('update-reload-btn').onclick = async () => {
        haptic(10);
        if (CLOUD && CLOUD.dirty) { try { await pushToCloud(); } catch (e) {} }
        worker.postMessage('SKIP_WAITING');
      };
    };
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          // Only an *update* if a previous version is already running this page.
          if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
        });
      });
      // Check for a new version when the app comes back to the foreground, at most every 30 min.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 30 * 60 * 1000) { lastCheck = Date.now(); reg.update().catch(() => {}); }
      });
    }).catch((err) => logClientError('sw-register', err));

    // Offline indicator on the account card's sync line.
    const reflectNetwork = () => { if (!navigator.onLine && CLOUD && CLOUD.user) setSyncStatus('Offline — changes will sync when you reconnect', 'pending'); };
    window.addEventListener('offline', reflectNetwork);
    window.addEventListener('online', () => { if (CLOUD && CLOUD.user) { if (CLOUD.dirty) pushToCloud(); else setSyncStatus('Synced'); } });
  }

  function initInstallPrompt() {
    const card = document.getElementById('install-card');
    const btn = document.getElementById('install-btn');
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (isStandalone) return; // already installed
    let deferred = null;
    window.addEventListener('beforeinstallprompt', (e) => {   // Android Chrome / Edge / desktop Chrome
      e.preventDefault(); deferred = e; card.style.display = 'block';
    });
    btn.addEventListener('click', async () => {
      if (!deferred) return;
      haptic(10);
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      deferred = null;
      if (choice && choice.outcome === 'accepted') card.style.display = 'none';
    });
    window.addEventListener('appinstalled', () => { card.style.display = 'none'; });
    // iPhone/iPad Safari has no install prompt — show instructions instead.
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) {
      card.style.display = 'block';
      btn.style.display = 'none';
      document.getElementById('install-sub').innerText = 'In Safari, tap the Share button, then "Add to Home Screen".';
    }
  }

  /* =========================================================================
     PROFILE + FIRST-RUN SETUP
  ========================================================================= */
  // Starter plans offered to brand-new players (the built-in athlete plan is the
  // original summer schedule).
  function starterPlan(kind) {
    const mk = (name, days, items) => ({ id: uid(), name, days, active: true, items: items.map(([t, c, m, x]) => makeSetItem(t, c, m, x)) });
    if (kind === 'athlete') return seedSummerSetLists().map(l => ({ ...l, name: l.name.replace(/^Summer · /, 'Athlete · ') }));
    if (kind === 'student') return [
      mk('Every Day', [0,1,2,3,4,5,6], [['Morning Devotional', 'Faith', 10, 30], ['Workout', 'Fitness', 30, 80], ['Stretch', 'Fitness', 10, 30], ['Read', 'Skills', 20, 50], ['Journal', 'Faith', 10, 40]]),
      mk('School Days', [1,2,3,4,5], [['Homework', 'School', 60, 150], ['Study Session', 'School', 45, 110], ['Prep Tomorrow\'s Bag', 'School', 5, 20]]),
      mk('Weekend Reset', [0,6], [['Plan The Week', 'Skills', 15, 40], ['Long Run', 'Fitness', 40, 110]])
    ];
    return [];
  }

  let obStep = 0, obPlan = 'athlete';
  function openOnboarding(nameOnly) {
    const ov = document.getElementById('onboarding');
    ov.classList.toggle('name-only', !!nameOnly);
    document.getElementById('ob-name').value = (STATE.profile && STATE.profile.name) || googleFirstName() || '';
    document.getElementById('ob-restore').style.display = (!nameOnly && cloudConfigured() && !CLOUD.user) ? 'block' : 'none';
    showObStep(0);
    ov.classList.add('open');
    setTimeout(() => document.getElementById('ob-name').focus(), 350);
  }
  function showObStep(n) {
    obStep = n;
    document.querySelectorAll('#onboarding .ob-step').forEach((el, i) => el.classList.toggle('active', i === n));
    document.querySelectorAll('#onboarding .ob-dot').forEach((el, i) => el.classList.toggle('on', i <= n));
  }
  function googleFirstName() {
    const md = CLOUD && CLOUD.user && CLOUD.user.user_metadata;
    const full = md && (md.given_name || md.full_name || md.name);
    return full ? cleanStr(String(full).split(' ')[0], 24) : '';
  }
  function saveProfileName(raw) {
    const name = cleanStr(raw, 24).trim();
    STATE.profile.name = name;
    STATE.profile.namePrompted = true;
    saveState();
    updateGreeting();
    const el = document.getElementById('char-name'); if (el) el.innerText = name || 'Player';
    const inp = document.getElementById('profile-name-input'); if (inp && document.activeElement !== inp) inp.value = name;
  }
  function finishOnboarding() {
    STATE.profile.onboarded = true;
    STATE.profile.namePrompted = true;
    saveState();
    document.getElementById('onboarding').classList.remove('open');
    haptic(20);
  }

  function wireOnboarding() {
    const ov = document.getElementById('onboarding');
    const nameInput = document.getElementById('ob-name');
    const toStep1 = () => {
      const v = nameInput.value.trim();
      if (!v) { nameInput.focus(); nameInput.classList.add('shake'); setTimeout(() => nameInput.classList.remove('shake'), 400); return; }
      saveProfileName(v);
      if (ov.classList.contains('name-only')) { finishOnboarding(); return; }
      haptic(8); showObStep(1);
    };
    document.getElementById('ob-next-1').addEventListener('click', toStep1);
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); toStep1(); } });
    document.getElementById('ob-skip-name').addEventListener('click', () => { STATE.profile.namePrompted = true; saveState(); finishOnboarding(); });
    document.getElementById('ob-restore-btn').addEventListener('click', () => { haptic(8); document.getElementById('google-signin-btn').click(); });
    document.querySelectorAll('#onboarding .ob-plan').forEach(card => card.addEventListener('click', () => {
      haptic(6); obPlan = card.dataset.plan;
      document.querySelectorAll('#onboarding .ob-plan').forEach(c => c.classList.toggle('selected', c === card));
    }));
    document.getElementById('ob-next-2').addEventListener('click', () => {
      STATE.setLists = starterPlan(obPlan);
      refreshQuestBoard();
      document.getElementById('ob-done-title').innerText = `You're all set, ${STATE.profile.name}.`;
      document.getElementById('ob-done-lists').innerText = obPlan === 'blank'
        ? 'Head to Quests → Set Lists to build your first routine.'
        : `${STATE.setLists.length} set lists are ready on your Quest Board — edit them any time in Quests → Set Lists.`;
      haptic(8); showObStep(2);
    });
    document.getElementById('ob-back-2').addEventListener('click', () => showObStep(0));
    document.getElementById('ob-finish').addEventListener('click', () => { finishOnboarding(); goToView('quests'); });

    // Name field in Settings
    const pInput = document.getElementById('profile-name-input');
    pInput.value = STATE.profile.name || '';
    pInput.addEventListener('change', () => saveProfileName(pInput.value));
    pInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') pInput.blur(); });
  }

  function maybeShowOnboarding() {
    if (!STATE.profile.onboarded) openOnboarding(false);
    else if (!STATE.profile.name && !STATE.profile.namePrompted) openOnboarding(true);
  }

  /* =========================================================================
     REMINDERS (Web Push via the Supabase `notify` Edge Function)
     The app only: asks permission, registers this device's push address, saves
     the person's reminder choices, and books one-off pushes (quest timer, test).
     Deciding what to send and when, and signing the pushes, happens on the server.
  ========================================================================= */
  const NOTIFY_KEY = 'arc365.notify.v1';
  const REMINDER_TYPES = [
    { key: 'morning', label: 'Morning plan', sub: "Today's quests and your first one", time: true },
    { key: 'sleep', label: 'Sleep reminder', sub: "Only if last night isn't logged", time: true },
    { key: 'streak', label: 'Streak saver', sub: 'Only if nothing is logged that day', time: true },
    { key: 'timer', label: 'Timer finished', sub: 'When a timed quest hits its target', time: false },
    { key: 'weekly', label: 'Weekly recap', sub: 'Sundays', time: true }
  ];
  const DEFAULT_PREFS = { enabled: false, morning_on: true, morning_time: '07:30', sleep_on: true, sleep_time: '09:00', streak_on: true, streak_time: '20:30',
                          timer_on: true, weekly_on: true, weekly_time: '18:00', quiet_start: '22:30', quiet_end: '07:00' };
  let NOTIFY = loadNotifyPrefs();
  let notifySaveTimer = null;

  function loadNotifyPrefs() {
    try { return Object.assign({}, DEFAULT_PREFS, JSON.parse(localStorage.getItem(NOTIFY_KEY)) || {}); } catch (e) { return { ...DEFAULT_PREFS }; }
  }
  function storeNotifyPrefs() { try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(NOTIFY)); } catch (e) {} }
  const hhmm = (t) => (typeof t === 'string' && /^\d{2}:\d{2}/.test(t)) ? t.slice(0, 5) : null;
  function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function vapidKey() { return (window.ARC365_CONFIG || {}).vapidPublicKey || ''; }
  function remindersAvailable() { return cloudConfigured() && /^[A-Za-z0-9_-]{80,100}$/.test(vapidKey()); }
  function userTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function b64uToBytes(str) {
    const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  }

  function prefsRow() {
    const row = { user_id: CLOUD.user.id, enabled: !!NOTIFY.enabled, tz: userTz() };
    REMINDER_TYPES.forEach(t => { row[`${t.key}_on`] = !!NOTIFY[`${t.key}_on`]; if (t.time) row[`${t.key}_time`] = NOTIFY[`${t.key}_time`]; });
    row.quiet_start = NOTIFY.quiet_start; row.quiet_end = NOTIFY.quiet_end;
    return row;
  }
  function saveNotifyPrefsSoon() {
    storeNotifyPrefs();
    clearTimeout(notifySaveTimer);
    notifySaveTimer = setTimeout(async () => {
      if (!CLOUD.user) return;
      const { error } = await CLOUD.client.from('notification_prefs').upsert(prefsRow(), { onConflict: 'user_id' });
      if (error) { logClientError('notify-prefs', error); setReminderStatus("Couldn't save — will retry", 'error'); }
    }, 600);
  }

  async function currentPushSub() {
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }
  // Make sure this device's push address is registered (also repairs it if the browser rotated it).
  async function ensurePushSubscription() {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(vapidKey()) });
    const j = sub.toJSON();
    const { error } = await CLOUD.client.from('push_subscriptions').insert({ user_id: CLOUD.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error && error.code !== '23505') throw error;   // 23505 = already registered
    return sub;
  }
  async function removePushSubscription() {
    try {
      const sub = await currentPushSub();
      if (!sub) return;
      if (CLOUD.user) await CLOUD.client.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    } catch (e) { logClientError('push-unsubscribe', e); }
  }

  async function enableReminders() {
    if (!pushSupported()) return;
    setReminderStatus('Asking for permission…', 'pending');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { NOTIFY.enabled = false; storeNotifyPrefs(); renderReminders(); return; }
    try {
      await ensurePushSubscription();
      NOTIFY.enabled = true; saveNotifyPrefsSoon();
      haptic(15);
    } catch (e) {
      logClientError('push-subscribe', e);
      NOTIFY.enabled = false; storeNotifyPrefs();
      setReminderStatus("Couldn't turn on reminders — try again", 'error');
      return;
    }
    renderReminders();
  }
  async function disableReminders() {
    NOTIFY.enabled = false; saveNotifyPrefsSoon();
    await removePushSubscription();
    renderReminders();
  }

  // Pull saved choices after sign-in, and quietly repair this device's registration.
  async function syncRemindersFromCloud() {
    if (!remindersAvailable() || !CLOUD.user) return;
    const { data, error } = await CLOUD.client.from('notification_prefs').select('*').eq('user_id', CLOUD.user.id).maybeSingle();
    if (error) { logClientError('notify-load', error); return; }
    if (data) {
      NOTIFY.enabled = !!data.enabled;
      REMINDER_TYPES.forEach(t => { NOTIFY[`${t.key}_on`] = !!data[`${t.key}_on`]; if (t.time) NOTIFY[`${t.key}_time`] = hhmm(data[`${t.key}_time`]) || NOTIFY[`${t.key}_time`]; });
      NOTIFY.quiet_start = hhmm(data.quiet_start) || NOTIFY.quiet_start; NOTIFY.quiet_end = hhmm(data.quiet_end) || NOTIFY.quiet_end;
      storeNotifyPrefs();
      if (data.tz !== userTz()) saveNotifyPrefsSoon();             // travelled / changed time zone
    }
    if (NOTIFY.enabled && pushSupported() && Notification.permission === 'granted') {
      try { await ensurePushSubscription(); } catch (e) { logClientError('push-repair', e); }
    }
    renderReminders();
  }

  function setReminderStatus(text, kind) {
    const el = document.getElementById('rem-status');
    if (el) el.innerHTML = `<span class="sync-dot ${kind || ''}"></span>${escapeHtml(text)}`;
  }
  function renderReminders() {
    const card = document.getElementById('reminders-card');
    if (!card) return;
    if (!remindersAvailable()) { card.style.display = 'none'; return; }
    card.style.display = 'block';
    const master = document.getElementById('rem-master');
    const body = document.getElementById('rem-body');
    const blocked = pushSupported() && Notification.permission === 'denied';
    let status, kind = '';
    if (!pushSupported()) status = "This browser can't show notifications. Open Arc 365 from its home-screen icon.";
    else if (!CLOUD.user) status = 'Sign in with Google above to turn on reminders.';
    else if (blocked) { status = 'Notifications are blocked. Phone Settings → Apps → Arc 365 (or Chrome) → Notifications → Allow.'; kind = 'error'; }
    else if (NOTIFY.enabled) status = 'On for this device';
    else { status = 'Off'; kind = 'pending'; }
    setReminderStatus(status, kind);
    const canToggle = pushSupported() && !!CLOUD.user && !blocked;
    master.classList.toggle('on', !!NOTIFY.enabled && canToggle);
    master.classList.toggle('disabled', !canToggle);
    master.setAttribute('aria-checked', String(!!NOTIFY.enabled && canToggle));
    body.style.display = NOTIFY.enabled && canToggle ? 'block' : 'none';
    document.getElementById('rem-rows').innerHTML = REMINDER_TYPES.map(t => `
      <div class="rem-row">
        <button class="toggle sm ${NOTIFY[`${t.key}_on`] ? 'on' : ''}" type="button" data-rem-toggle="${t.key}" role="switch" aria-checked="${!!NOTIFY[`${t.key}_on`]}" aria-label="${escapeHtml(t.label)}"><div class="toggle-knob"></div></button>
        <div class="rem-text"><div class="rem-label">${escapeHtml(t.label)}</div><div class="rem-sub">${escapeHtml(t.sub)}</div></div>
        ${t.time ? `<button class="rem-time" type="button" data-rem-time="${t.key}" ${NOTIFY[`${t.key}_on`] ? '' : 'disabled'}>${formatTimeDisplay(NOTIFY[`${t.key}_time`])}</button>` : ''}
      </div>`).join('');
    document.getElementById('rem-quiet-start').innerText = formatTimeDisplay(NOTIFY.quiet_start);
    document.getElementById('rem-quiet-end').innerText = formatTimeDisplay(NOTIFY.quiet_end);
  }

  function wireReminders() {
    renderReminders();
    document.getElementById('rem-master').addEventListener('click', (e) => {
      if (e.currentTarget.classList.contains('disabled')) {
        if (!CLOUD.user) document.getElementById('account-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      haptic(8);
      if (NOTIFY.enabled) disableReminders(); else enableReminders();
    });
    document.getElementById('rem-rows').addEventListener('click', (e) => {
      const tg = e.target.closest('[data-rem-toggle]');
      if (tg) { haptic(6); const k = tg.dataset.remToggle; NOTIFY[`${k}_on`] = !NOTIFY[`${k}_on`]; saveNotifyPrefsSoon(); renderReminders(); return; }
      const tb = e.target.closest('[data-rem-time]');
      if (tb && !tb.disabled) {
        const k = tb.dataset.remTime; const t = REMINDER_TYPES.find(x => x.key === k);
        openWheelPicker(t.label, NOTIFY[`${k}_time`], (val) => { NOTIFY[`${k}_time`] = val; saveNotifyPrefsSoon(); renderReminders(); });
      }
    });
    ['start', 'end'].forEach(which => document.getElementById(`rem-quiet-${which}`).addEventListener('click', () => {
      openWheelPicker(which === 'start' ? 'Quiet from' : 'Quiet until', NOTIFY[`quiet_${which}`], (val) => { NOTIFY[`quiet_${which}`] = val; saveNotifyPrefsSoon(); renderReminders(); });
    }));
    document.getElementById('rem-test-btn').addEventListener('click', async (e) => {
      const btn = e.currentTarget; btn.disabled = true; haptic(8);
      const { error } = await CLOUD.client.from('scheduled_pushes').insert({ user_id: CLOUD.user.id, kind: 'test', send_at: new Date().toISOString(),
        title: '🔔 Test from Arc 365', body: "Reminders are working — you'll get these even when the app is closed." });
      if (error) { logClientError('notify-test', error); setReminderStatus(error.message === 'rate_limited' ? 'Wait a few seconds between tests' : "Couldn't send a test — try again", 'error'); }
      else setReminderStatus('Test sent — it should arrive within a minute', 'pending');
      setTimeout(() => { btn.disabled = false; }, 30000);
    });
  }

  // ---- Quest timer → server push when the target time is reached ----
  async function scheduleTimerPush() {
    const t = readTimer();
    if (!t || !t.startedAt || !NOTIFY.enabled || !NOTIFY.timer_on || !CLOUD.user || !remindersAvailable()) return;
    const q = buildTodaysQuests(new Date()).find(x => x.id === t.questId);
    const target = q ? parseMinutes(q.time) : 0;
    if (!target) return;
    const remaining = target * 60000 - timerElapsedMs(t);
    if (remaining < 30000 || remaining > 11 * 3600000) return;
    await cancelTimerPush(t);
    const { data, error } = await CLOUD.client.from('scheduled_pushes').insert({
      user_id: CLOUD.user.id, kind: 'timer', send_at: new Date(Date.now() + remaining).toISOString(),
      title: `⏱ ${clipText(q.title, 40)} hit its ${target}-min target`, body: `Wrap up and check it off for the full +${q.baseXp || q.xp} XP.`, quest_id: q.id
    }).select('id').single();
    if (error) { logClientError('timer-push', error); return; }
    const cur = readTimer();
    if (cur && cur.questId === t.questId) { cur.pushId = data.id; try { localStorage.setItem(TIMER_KEY, JSON.stringify(cur)); } catch (e) {} }
  }
  async function cancelTimerPush(t) {
    if (!t || !t.pushId || !CLOUD.user) return;
    const { error } = await CLOUD.client.from('scheduled_pushes').delete().eq('id', t.pushId);
    if (error) logClientError('timer-push-cancel', error);
  }
  function clipText(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  // ---- Tapping a notification / home-screen shortcut lands here ----
  function handleAppRoute(search) {
    const params = new URLSearchParams(search || '');
    const n = params.get('n'); const q = params.get('q');
    if (!n) return;
    const questId = q && SAFE_ID.test(q) ? q : null;
    if (document.getElementById('onboarding').classList.contains('open')) return;
    if (viewOffset !== 0) setViewOffset(0);
    switch (n) {
      case 'quests': goToView('quests'); break;
      case 'progress': goToView('progress'); break;
      case 'sleep': goToView('home'); openSleepModal(); break;
      case 'start': {
        goToView('quests');
        const quest = questId && quests.find(x => x.id === questId);
        if (quest && !quest.completed) { const t = readTimer(); if (!t || t.questId !== questId) startTimer(questId); }
        break;
      }
      case 'complete': {
        goToView('quests');
        const quest = questId && quests.find(x => x.id === questId);
        if (quest && !quest.completed) window.handleQuestCheckClick(questId);
        break;
      }
    }
  }
  function wireAppRoutes() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'arc-notification' && typeof e.data.route === 'string') handleAppRoute(e.data.route);
    });
    // Kept in sessionStorage until handled, so it survives a reload (e.g. cloud sync pulling
    // in newer progress right after the app opens from a notification).
    const ROUTE_KEY = 'arc365.route';
    if (/[?&]n=/.test(location.search)) {
      try { sessionStorage.setItem(ROUTE_KEY, JSON.stringify({ route: location.search, at: Date.now() })); } catch (e) {}
      history.replaceState(null, '', location.pathname);
    }
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(ROUTE_KEY)); } catch (e) {}
    if (pending && Date.now() - pending.at < 60000) {
      const started = Date.now();
      const run = () => {
        if (CLOUD.user && !CLOUD.ready && Date.now() - started < 8000) { setTimeout(run, 300); return; }   // let sync settle first
        try { sessionStorage.removeItem(ROUTE_KEY); } catch (e) {}
        handleAppRoute(pending.route);
      };
      setTimeout(run, 350);
    } else { try { sessionStorage.removeItem(ROUTE_KEY); } catch (e) {} }
  }

  /* ============ EVENT DELEGATION (no inline onclick — lets the CSP block inline script) ============ */
  document.addEventListener('click', (e) => {
    const rt = e.target.closest('[data-radar-toggle]');
    if (rt) {
      const card = document.getElementById(`${rt.dataset.radarToggle}-radar`);
      const toList = !card.classList.contains('as-list');
      card.classList.toggle('as-list', toList);
      rt.textContent = toList ? 'Chart' : 'List';
      haptic(6);
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const id = el.dataset.id;
    switch (el.dataset.action) {
      case 'open-setlists': window.openSetListManager(); break;
      case 'close-rankup': document.getElementById('rankup-overlay').classList.remove('open'); break;
      case 'quest-check': window.handleQuestCheckClick(id); break;
      case 'task-toggle': window.toggleTask(id); break;
      case 'task-delete': window.deleteTask(id); break;
      case 'timer-start': startTimer(id); break;
      case 'timer-pause': pauseTimer(); break;
      case 'timer-resume': resumeTimer(); break;
      case 'timer-stop': stopTimer(); break;
      case 'timer-pill': goToView('quests'); break;
      case 'day-prev': haptic(6); setViewOffset(viewOffset + 1); break;
      case 'day-next': haptic(6); setViewOffset(viewOffset - 1); break;
    }
  });

  /* ============ INIT ============ */
  recomputeStreak();
  checkAchievements();
  saveState();

  updateGreeting();
  setQuestDate();
  renderQuests();
  renderTasks();
  wireTaskModal();
  wireSetLists();
  wireTimeModal();
  updateHomeStats();
  wireHomeCategoryRow();
  wireXpChartOnce();
  wireSettings();
  wireNav();
  wireSwipeNav();
  wireSleepModal();
  wireWheelModal();
  wireCalendarModal();
  wireOptionModal();
  wireConfirmModal();
  initCloud();
  initOfflineSupport();
  wireReminders();
  wireAppRoutes();
  wireOnboarding();
  syncTimerUI();
  maybeShowOnboarding();
  initInstallPrompt();
  schedulePrerender();

  // Boot screen: brief, deliberate splash rather than an abrupt blank-to-content flash.
  setTimeout(() => { document.getElementById('boot-screen').classList.add('hide'); }, 550);

