# Graph Report - SUMMERGRIND  (2026-12-27)

## Corpus Check
- Corpus is ~39,879 words - fits in a single context window. You may not need a graph.

## Summary
- 315 nodes · 820 edges · 21 communities (19 shown, 2 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- App state & definitions
- Data tab stats & reviews
- Cloud sync & reminders
- Quests, timer & XP
- Notify server function
- Tasks & pickers
- Char page ranks & radar
- Set list editor
- Database tables & rules
- Sleep logging
- App manifest
- Input sanitizing
- Backup import/export
- Profile & onboarding save
- Streak freeze items
- Tab navigation & swipe
- Service worker
- Time wheel picker
- Onboarding flow

## God Nodes (most connected - your core abstractions)
1. `haptic()` - 32 edges
2. `todayKey()` - 17 edges
3. `renderProgress()` - 17 edges
4. `saveSleepEntry()` - 16 edges
5. `escapeHtml()` - 15 edges
6. `initCloud()` - 15 edges
7. `sanitizeState()` - 13 edges
8. `saveState()` - 13 edges
9. `renderQuests()` - 13 edges
10. `wireSetLists()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `renderQuestCard()` --calls--> `escapeHtml()`  [EXTRACTED]
  app.js → app.js  _Bridges community 6 → community 3_
- `renderReminders()` --calls--> `escapeHtml()`  [EXTRACTED]
  app.js → app.js  _Bridges community 6 → community 2_
- `renderSetListManager()` --calls--> `escapeHtml()`  [EXTRACTED]
  app.js → app.js  _Bridges community 6 → community 7_
- `renderTasks()` --calls--> `escapeHtml()`  [EXTRACTED]
  app.js → app.js  _Bridges community 6 → community 5_
- `setQuestDate()` --calls--> `escapeHtml()`  [EXTRACTED]
  app.js → app.js  _Bridges community 6 → community 1_

## Import Cycles
- None detected.

## Communities (21 total, 2 thin omitted)

### Community 0 - "App state & definitions"
Cohesion: 0.06
Nodes (35): ACHIEVEMENT_DEFS, ATTRIBUTE_DEFS, buildDonutReal(), calPickerViewDate, CATEGORY_DEFS, CATEGORY_NAMES, CATEGORY_TO_ATTRIBUTES, closeConfirmDialog() (+27 more)

### Community 1 - "Data tab stats & reviews"
Cohesion: 0.09
Nodes (35): animateYearCountersReal(), buildCalendarReal(), buildCategoryCardsReal(), buildCoachReal(), buildMonthlyReviewReal(), buildQuestsForView(), buildRecordsReal(), buildSleepAnalyticsReal() (+27 more)

### Community 2 - "Cloud sync & reminders"
Cohesion: 0.15
Nodes (31): applyCloudState(), b64uToBytes(), cloudConfigured(), currentPushSub(), disableReminders(), enableReminders(), ensurePushSubscription(), initCloud() (+23 more)

### Community 3 - "Quests, timer & XP"
Cohesion: 0.15
Nodes (29): cancelTimerPush(), checkAchievements(), clearTimer(), clipText(), closeTimeModal(), completeQuestWithTime(), computeTimeBasedXP(), formatClock() (+21 more)

### Community 4 - "Notify server function"
Cohesion: 0.15
Nodes (27): RFC-8291, RFC-8292, b64uDecode(), b64uEncode(), clip(), concat(), DOW_NAMES, encryptPayload() (+19 more)

### Community 5 - "Tasks & pickers"
Cohesion: 0.13
Nodes (21): addTask(), buildBuffsReal(), closeCalendarPicker(), closeOptionPicker(), closeTaskModal(), computeTaskXP(), formatDateDisplay(), openCalendarPicker() (+13 more)

### Community 6 - "Char page ranks & radar"
Cohesion: 0.15
Nodes (21): attributeLevelInfo(), attributeRank(), bossDifficulty(), buildAchievementsReal(), buildAttributesReal(), buildBossReal(), buildCharHeroReal(), buildRadar() (+13 more)

### Community 7 - "Set list editor"
Cohesion: 0.21
Nodes (18): closeSetListEditor(), closeSetListManager(), commitSlItem(), dayDotsHTML(), libItem(), makeSetItem(), openSetListEditor(), renderSetListManager() (+10 more)

### Community 8 - "Database tables & rules"
Cohesion: 0.21
Nodes (15): public.user_state, public.user_state_before_write(), user_state_before_write, notification_prefs_touch, public.notification_log, public.notification_prefs, public.notification_prefs_touch(), public.push_subscriptions (+7 more)

### Community 9 - "Sleep logging"
Cohesion: 0.20
Nodes (15): buildWheelColumn(), calcSleepDuration(), closeSleepModal(), formatTimeDisplay(), highlightWheelCenter(), openSleepModal(), openWheelPicker(), saveSleepEntry() (+7 more)

### Community 10 - "App manifest"
Cohesion: 0.14
Nodes (13): background_color, categories, description, display, icons, id, name, orientation (+5 more)

### Community 11 - "Input sanitizing"
Cohesion: 0.25
Nodes (11): cleanCategory(), cleanInt(), cleanIso(), cleanNumMap(), cleanSleep(), cleanStr(), defaultState(), googleFirstName() (+3 more)

### Community 12 - "Backup import/export"
Cohesion: 0.33
Nodes (7): applySettingsTogglesToDOM(), closeImportModal(), confirmImport(), exportBackup(), handleImportFileSelected(), isValidBackupShape(), wireSettings()

### Community 13 - "Profile & onboarding save"
Cohesion: 0.43
Nodes (7): archiveSetLists(), finishOnboarding(), refreshQuestBoard(), saveProfileName(), saveState(), updateGreeting(), wireOnboarding()

### Community 14 - "Streak freeze items"
Cohesion: 0.67
Nodes (4): activateStreakFreeze(), buildItemsReal(), renderItems(), showConfirm()

### Community 15 - "Tab navigation & swipe"
Cohesion: 0.50
Nodes (4): goToView(), markBusy(), wireHomeCategoryRow(), wireSwipeNav()

### Community 16 - "Service worker"
Cohesion: 0.50
Nodes (3): ACTION_ROUTES, ASSETS, CACHEABLE_HOSTS

### Community 17 - "Time wheel picker"
Cohesion: 0.67
Nodes (3): closeWheelPicker(), getWheelSelectedValue(), wireWheelModal()

### Community 18 - "Onboarding flow"
Cohesion: 0.67
Nodes (3): maybeShowOnboarding(), openOnboarding(), showObStep()

## Knowledge Gaps
- **2 isolated node(s):** `RFC-8291`, `RFC-8292`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 57 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `animateYearCountersReal()` connect `Data tab stats & reviews` to `App state & definitions`, `Char page ranks & radar`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **What connects `RFC-8291`, `RFC-8292` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `App state & definitions` be split into smaller, more focused modules?**
  _Cohesion score 0.05547652916073969 - nodes in this community are weakly interconnected._
- **Why does `haptic()` connect `Quests, timer & XP` to `App state & definitions`, `Cloud sync & reminders`, `Tasks & pickers`, `Char page ranks & radar`, `Set list editor`, `Sleep logging`, `Backup import/export`, `Profile & onboarding save`, `Tab navigation & swipe`, `Time wheel picker`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **Should `Data tab stats & reviews` be split into smaller, more focused modules?**
  _Cohesion score 0.09206349206349207 - nodes in this community are weakly interconnected._
- **Why does `renderProgress()` connect `Data tab stats & reviews` to `App state & definitions`, `Quests, timer & XP`, `Char page ranks & radar`?**
  _High betweenness centrality (0.001) - this node is a cross-community bridge._
- **Should `Cloud sync & reminders` be split into smaller, more focused modules?**
  _Cohesion score 0.14623655913978495 - nodes in this community are weakly interconnected._