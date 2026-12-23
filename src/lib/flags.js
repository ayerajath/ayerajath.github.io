// Build-time feature flags. Vite inlines these when the site is built, so a
// flag that is off ships none of its pages or routes.
//
// WORKLOG: the worklog redesign: the "systems that run on their own" homepage,
// the /log page and the new site description. Off by default.
//   Local preview: VITE_FLAG_WORKLOG=true npm run build   (or npm run dev)
//   Live site:     set the repository variable VITE_FLAG_WORKLOG to true in
//                  GitHub (Settings → Secrets and variables → Actions →
//                  Variables), then re-run the deploy workflow.
//
// BEND: visitors can reshape the site and play it as a game (see src/bend). ON
// by default; set VITE_FLAG_BEND to false, in the same places as above, to turn
// it off. Works with either homepage, so it can be on while WORKLOG is off.
// eslint-disable-next-line no-undef -- defined in vite.config.js
export const WORKLOG = __FLAG_WORKLOG__;
// eslint-disable-next-line no-undef -- defined in vite.config.js
export const BEND = __FLAG_BEND__;
