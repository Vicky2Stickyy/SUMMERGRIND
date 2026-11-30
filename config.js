/*
 * Public client configuration — safe to commit.
 *
 * Only put PUBLIC values here. The Supabase "anon" / "publishable" key is designed
 * to be shipped to browsers: on its own it can do nothing that row-level security
 * (supabase/migrations/001_user_state.sql) doesn't allow for the signed-in user.
 *
 * NEVER put the "service_role" / "secret" key, a database password, or any other
 * secret in this file or anywhere else in this repo. Those belong only in a
 * server-side environment (e.g. Supabase Edge Function secrets).
 *
 * Leave both values empty to ship the app with cloud sync turned off.
 */
window.ARC365_CONFIG = Object.freeze({
  supabaseUrl: "https://hseuzhbtlbkherbodewn.supabase.co",
  supabaseAnonKey: "sb_publishable_qP-g1_c4XBru18kOoBMIQQ_UZne0YUf",  // public "publishable" key — safe to ship
  // Public half of the reminder signing key. The private half lives only in
  // Supabase → Edge Functions → Secrets (VAPID_PRIVATE_KEY). Leave empty to hide Reminders.
  vapidPublicKey: "BGSUZ0_ZerkM_RgPOrhOZyTlZ9Tgap3Itlf8FNNoYn7KOR3a2jrOH900P9bLj5MmY0J34kYNa6BjeRb0lB5FI6w"
});
