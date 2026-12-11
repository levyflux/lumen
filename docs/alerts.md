# Client-side alerts · rc.36

**Alerts only fire while this tab is open.** Lumen is permanently client-side:
there is no server, background delivery guarantee or cross-device synchronization.
There is no alert count limit. Browser memory and localStorage remain finite.
On a phone, keep the tab foregrounded and the screen awake. iOS Safari can suspend
JavaScript/audio when locked or backgrounded; vibration and persistent system
notifications are not available on every browser.

## Create and manage

Open `⋯ → 提醒 → 新增高级提醒 / 声音 / Webhook`, or call `chart.alerts.open()`.
Alt+A / the crosshair bell and a horizontal drawing's `设提醒` keep their existing
price-alert behavior. Every price/script row has a settings button. Script
condition enablement and frequency still belong to the existing script bell.

- Price: touch, crossing up, crossing down, tick or percentage tolerance.
- Indicator: price against a chart MA/EMA (or another registered line), a line
  against a constant, or one output against another (for example MACD/signal).
  Choose an existing chart instance to retain its parameters, or a built-in
  and MA length. Built-in/custom registry validation applies.
- Drawing: horizontal line/ray, trendline/ray/extended line evaluated at bar time;
  linear extrapolation, not a screen-coordinate intersection. Rays are undefined
  before their anchor. Moving a line establishes a new baseline, rather than
  triggering an alert simply because a drawing moved. Removing/reordering a
  referenced drawing requires reselecting it: references currently use its index.
- Indicator/drawing alerts default to bar close in the UI; intrabar is optional.
  The API also defaults indicator/drawing conditions to close; price defaults to
  intrabar to preserve existing behavior. Closed-bar evaluation happens
  when the next **explicit live** bar arrives, after the chart update flush.
  History loading/replacement resets the baseline and cannot fire notifications.
  Same-bar evaluation is deduplicated; gap jumps across a level count as crossings.
  Intrabar observes delivered updates, not unreceived exchange ticks. Multiple
  updates coalesced into one chart frame can omit intermediate excursions.
- Once is the default. Repeat re-arms after `cooldown` (milliseconds, ≥1000).
  Snooze re-arms after 5/15/60 minutes; deadlines survive reload. Nothing rings
  simply because a deadline expires or a persisted alert is restored.

## Alarm

Opt in per alert, or save alarm/volume/cooldown as a global localStorage default.
The first user gesture after the alert UI loads attempts Web Audio unlock; the
explicit **点击启用声音** button can retry blocked autoplay. Saving an alarm also
attempts unlock. This creates synthesized tones, never downloads audio files.

Ringing uses generated repeating audio, optional `navigator.vibrate`, a flashing
document title, a persistent banner and granted browser Notification with
`requireInteraction`. Unsupported features fail safely. Dismiss stops the alarm;
Snooze stops it and schedules re-arm. Default maximum ring duration is120 seconds,
configurable1–600 seconds; volume0–1. Audio/timers stop when dismissed/capped or
chart destroyed. Notification permission is requested only from a UI create/save
action; API/agent calls never prompt. Existing denied permission uses page UI.

## Browser webhook (off by default)

**The request is sent from this browser. The URL and template are stored locally
and the endpoint receives alert data. Do not put secrets you cannot afford to
expose in the URL. Works only while this tab is open.** Local storage is not a
secret vault. CORS, connectivity and browser suspension can prevent delivery.
There is no relay, retry queue or background delivery.

HTTPS only, except HTTP localhost/127.0.0.1/[::1]. Credentials in URLs and fragments
are rejected. Default Content-Type is `text/plain`; `application/json` may need a
CORS preflight. Credentials are omitted; redirects are rejected; no referrer.
Timeout defaults5 seconds (100–30000ms), rate limit defaults5 requests/minute per
endpoint (1–60). Failures appear in the dialog with a generic redacted message;
no endpoint path/query, headers or body are logged. No automatic retries.

Placeholders represent **whole JSON values** (not interpolated string fragments):

```json
{"symbol":{{symbol}},"price":{{price}},"time":{{time}},"alert":{{alert}},"condition":{{condition}},"interval":{{interval}},"value":{{value}}}
```

Values are JSON encoded then parsed/serialized; quotes/newlines remain data.
A quoted whole token, `"{{symbol}}"`, is accepted, but string-fragment expansion
is unsupported. `interval` is milliseconds, `time` epoch milliseconds; advanced
`value` is the evaluated price/line difference. Only user-created/enabled alerts
send requests, plus the explicit **发送测试** button. Merely opening or editing
webhook settings does not send anything.

## API / agent

```js
await chart.alerts.createAdvanced({price:1600, condition:'up', options:{
  kind:'indicator', left:'price', right:{id:'EMA',params:{period:20},output:'value'},
  mode:'close', alarm:true, volume:.5, maxRing:120000, repeat:false
}});
await chart.alerts.configure(id,{alarm:true});
await chart.alerts.setDefaults({alarm:true,volume:.3});
await chart.alerts.alarm('snooze',id,5); // or 'dismiss'; 'unlock' needs a gesture
const json=await chart.alerts.export(); // omits the entire webhook config
await chart.alerts.import(json,{mode:'merge'}); // 'replace' validates before mutation
```

`chart.exec` commands: `alerts.create`, `alerts.configure`, `alerts.export`,
`alerts.import`. Mutations respect agent read-only mode. Agent `getState` strips
webhook configuration. Export version2 stores only price/condition/validated
options; import creates fresh armed IDs, never replays triggered history.
Unknown fields are dropped; invalid types/URLs/conditions are rejected. Imports
are limited to1MiB, independent of the unlimited in-memory alert count. Export
only includes webhook details with explicit `{includeSecrets:true}` (UI checkbox).
Script condition enablement/mode and alarm options are included as local script
references. Source is not exported by the alert dialog: restore/import the scripts
first; a missing script reference rejects import before changing the alert book.
Script alarm/webhook settings use the same per-chart scope; snoozed script alerts
use the existing script re-arm API. Client clocks and background timer throttling
can delay snooze; they never constitute a historical trigger.

## External verification

Run `npm start`, then:
`LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev24-capture.mjs`.
The capture stubs Notification, AudioContext and webhook responses, uses only the
local recorded demo and writes `dev24-results.json`. It does not test
real speaker volume, OS permissions, iOS suspension or delivery across CORS.
