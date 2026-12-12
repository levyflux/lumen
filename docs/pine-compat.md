# Lumen Script: Pine Script® syntax compatibility

TradingView and Pine Script are trademarks of TradingView, Inc. Lumen is an independent project and is not affiliated with or endorsed by TradingView.

## Current compatibility

The 56 original fixtures produce **51 pass / 2 partial / 3 fail**. A partial result runs with reported approximations. A failed fixture has unsupported constructs. These are expectations for this repository's corpus, not a success rate for TradingView community scripts. Inspect line diagnostics before relying on calculations, alerts or strategy results. The maintainer checkout includes the source fixtures and expected outcomes in tests/pine-corpus/manifest.json.

**Lumen is a Pine-inspired compatible SUBSET, not full Pine Script, not affiliated
with TradingView. Most community Pine scripts will not run unmodified.** This
mode is an explicit translation/report layer over the existing Lumen parser and
bounded interpreter, not an alternative execution engine.

## Paste, analyze, run

Open `⋯ → Lumen Script…`, paste text, and open **兼容性报告**. Detection recognizes
`//@version=4`,5 or6 and bare `indicator()/strategy()/study()/library()` declarations.
Use `//@version=lumen1` to explicitly keep native mode. Bare shared declaration
syntax is ambiguous; COMPAT accepts it with the same existing runtime rules.

The editor keeps the entire original text, including pasted/file CRLF line
endings, in its source model. A textarea may display normalized newlines, but
save/export/copy preserves the original source until you edit it. There is no
`maxLength` truncation. Exceeding16384 UTF-16 code units refuses compilation with
an explicit message; it never silently trims to that limit. File opening has a
separate1MiB safety cap and reports refusal without changing the existing text.

The desktop report is an editor disclosure. In the small mobile sheet, expanding
editor operations/report uses the available body area; close that disclosure to
return to code and saved scripts. The code/list retain independent scrolling.
The shared mobile sheet remains≤55dvh and reserves at least280px of price space
when the host's existing sheet budget supports it.

```js
const report = await chart.scripts.analyze(source); // read-only; no script restore
// {mode, supported, partial, canRun, unsupported:[], infos:[]}
const result = await chart.scripts.compile(source); // compile diagnostic + report
const key = chart.scripts.add(source);              // same queued indicator API
await chart.scripts.ready();                        // registration failures surface
await chart.exec({cmd:'script.analyze',source});    // allowed in agent readOnly mode
```

`canRun` means static compile succeeded, not a promise that every runtime input,
resource budget or type will succeed. Runtime errors still show original line/col
and leave the chart operational. No script is added by analyze or compile.

## Reading the report

Each entry has `line`, `col`, `snippet`, `severity`, `code`, `message`, `suggestion`.
Positions are1-based and refer to original source, not rewritten tokens.

- **info**: mapped syntax or harmlessly ignored presentation metadata.
- **warning**: an explicit approximation or safely skipped isolated construct.
  The result is `partial`, never silently reported as fully supported.
- **error**: cannot safely run. Dependency errors identify statements which need
  an unsupported value. No version of that script is installed.

An isolated unsupported `polyline.new()` may be omitted with a
warning while an independent `plot(ta.sma(...))` runs. Unsupported bindings taint
all dependent statements transitively, including tuple/reassignment/function
uses. Controls containing both unsupported constructs and output/order effects
are refused conservatively; COMPAT does not guess that dropping effects is safe.
The scanner reports known unsupported namespaces independently, rather than only
the first compiler error. Ordinary syntax/type errors may stop parsing at the
first diagnostic; fix it and reanalyze to expose subsequent syntax problems.

## Mapped subset

| Area | Mapping / bounds |
| --- | --- |
| Declarations | indicator/strategy; title first positional or first `title=`; legacy study. shorttitle, precision, format, max_bars_back and other render metadata ignored with info; max_labels/lines/boxes_count enforce actual FIFO caps. Meaningful unsupported arguments, such as indicator timeframe or alternative order timing, refuse. |
| Inputs | int/float/bool/string/source/color; timeframe/symbol as bounded strings; minval/maxval/step/options checked; group/tooltip/inline/display/confirm ignored with info. Color defaults can be literal/named/rgb/new constants. source inputs currently use the five OHLCV columns. |
| Syntax | comments; arithmetic/comparison/logic/ternary; history; var; typed binding annotations removed with info (runtime operations remain checked, not a Pine static type system); tuple/single/multiline functions; four-space if/else/for/while blocks or existing braces. |
| if/switch expressions | Single-expression branches, switch with/without a selector and optional default; lowered to lazy ternaries. Complex statement-valued branches are refused. |
| varip | Bounded passive-live primitive snapshots; see the exact rollback limits below. |
| Existing TA | sma/ema/rma/wma/vwma/hma/rsi/macd/bb/stoch/atr/tr/cci/mfi/obv/vwap/highest/lowest/change/roc/mom/crossover/crossunder/cross/rising/falling/barssince/valuewhen/pivothigh/pivotlow/supertrend. Native rules/quotas still apply. highest/lowest and pivot source overloads supplied explicitly; ta.tr/ta.obv variable forms map to functions. |
| Extra TA | cum,sum,variance,median,percentrank,linreg, optional biased stdev; dmi delegates ADX with equal DI/ADX lengths; sar delegates SAR when start=increment. Differing dmi lengths/SAR increments refuse at runtime. |
| Legacy v4 | study, input inference and unqualified recognized TA functions map with info. No broad v4 compatibility claim; checked built-in method forms are supported in rc.42. |
| math | Existing functions plus log10 and bounded decimal round; Pine math.sum(source,length) is a rolling sum (native lumen1 math.sum remains variadic). seeded deterministic random is supported (default seed42), plus pi/e/phi and round_to_mintick. |
| color | Existing/named palette, rgb, new, bounded RGB from_gradient. Dynamic plot metadata remains unsupported; dynamic bgcolor is supported. |
| Strings | str.tostring primitives (# / #.## up to8 decimals), str.format positional {0} placeholders; max256 result chars, no host coercion or arbitrary formatting code. Dynamic alert messages still require the native alert API's constant-metadata rules. |
| Outputs | Existing plot/hline/fill/bgcolor/shape/char registry path. Cross-style approximated as circles with warning. Zero offset accepted; nonzero offsets refuse. display/trackprice/editable/show_last/force_overlay ignored with warning. No implicit barcolor renderer. |
| security | Existing completed-HTF semantics, barmerge constants,≤2 contexts; optional existing getSecurityBars hook only. No new network path. |
| Metadata | syminfo tickerid/ticker/mintick/pointvalue; timeframe period/multiplier/intraday/daily/weekly; barstate first/last. Snapshot flags are approximate with warning: realtime=false, confirmed excludes the final bar, history=true. Pointvalue defaults1. |
| Strategies/alerts | Existing bounded next-open broker, stop-before-limit ordering, existing client-only alertcondition/alert activation. Strategy fill-model differences are warnings. Nothing runs on a server. |

Named TA arguments, arbitrary formatting, exchange sessions, arbitrary host object APIs,
arbitrary plot offsets and full realtime Pine rollback semantics are not promised.
Unknown calls/constants fail with positioned diagnostics rather than being invented.
Input constraints and colors remain subject to the existing indicator settings UI.

## Important numeric differences

- Pine `ta.ema` / `ta.macd` now use the **first finite value** and recursive
  alpha=2/(length+1); missing source values retain the preceding result.
  Hand fixture EMA3 [2,4,8,10] → [2,3,5.5,7.75]. The existing public/native
  EMA indicator keeps its period-SMA seed. See the official
  [variable-declarations EMA recurrence](https://www.tradingview.com/pine-script-docs/language/variable-declarations/).
- VWAP uses **UTC-day anchoring**, not the exchange/session calendar; warning.
- Existing indicator NaN/warm-up and reference definitions remain unchanged.
  COMPAT does not silently swap the library's mathematics to claim parity.
- Strategy next-open/stop-first same-bar behavior is simplified; not Pine's full
  OHLC path simulation. DMI/SAR supported parameter subsets are explicit.

## Explicitly unsupported

Polyline/chart.point, remote library resolution, arbitrary object access, network/global APIs,
unseeded entropy, general object coercion, request.* beyond supported security, nested security and recursive calls.
Use the bounded array/label/line/box/table subset below; this is not an implementation of all Pine objects or libraries. Forbidden sandbox identifiers are fatal even inside
otherwise-unused unsupported statements. User strings/comments are never rewritten.

## Limits and architecture

Compatibility scan≤12000 tokens, then existing compilation limits: source16384
characters,600 lines,6000 tokens,2000 AST nodes,48 nesting,32 functions,32 inputs,
128 variables/history series,16 plots,32 TA calls,5000 bars,2000 lookback,
20000 operations/bar,2million total,250ms cooperative run time,1000 loop iterations,
5000 iterations/bar,8 loop nesting,2 security contexts,2000 marks. Existing Worker
startup/execution deadlines remain. Helpers charge work against the same budget.
No eval/new Function, host-property access, dependency or server is added.

`script-compile.mjs` is a small gateway; Pine scanning/mapping/runtime/report UI are
lazy modules. Native `//@version=lumen1` does not load COMPAT. Worker builds also
emit lazy sibling chunks. Token edits retain a source-offset map; the original
AST interpreter receives remapped diagnostic positions and whitelisted helpers.
With no script loaded there is no new render or animation-frame work.

## rc.41 arrays and opaque object references

`array.new_float/int/bool/string/color/line/label/box(size=0, initial_value=na)`;
`array.new<type>()` constructors; `from`, `get/set`, `push/pop`, `unshift/shift`,
`insert/remove`, `size/clear`, `slice/concat/copy`, `sort/reverse`, `includes/indexof`,
`sum/avg/min/max/stdev/median/first/last`. Arrays are references; `copy()` and
**slice() are independent shallow copies, not Pine slice views**. `concat` mutates
and returns the first array. Numeric aggregates ignore na; empty results are na.
`for x in a` and `for [i,x] in a` use a bounded snapshot of the references present
on entry; mutations do not extend the loop. Typed arrays validate insertions.
Indexing uses `array.get`, never arbitrary JS brackets; `x[n]` remains history.
Out-of-range get/set/remove and empty pop/shift/first/last are positioned errors.
Non-var bindings re-create arrays each bar; var bindings retain their references.

`label.new` accepts x/y/text, xloc/yloc, color/textcolor/style/size/tooltip;
set_xy/x/y/text/color/textcolor/style/size/tooltip, get_x/y/text and delete.
Supported label styles: up/down/left/right/none/circle/square/diamond (including
Pine `label.style_label_up/down/left/right`, `label.style_none/circle/...`). Tooltip
text is retained in script state; there is **no per-object hover/hit-test UI**.
`line.new`, set_xy1/xy2/x1/x2/y1/y2/color/width/style/extend, get_x1/x2/y1/y2,
get_price (bar-index extrapolation only), delete; solid/dashed/dotted and
arrow_left/right/both. `box.new`, set_lefttop/rightbottom/left/right/top/bottom,
bgcolor/border_color/border_width/border_style/text/text_color/extend,
get_left/right/top/bottom, delete. xloc.bar_index/bar_time, yloc.price/abovebar/belowbar.
`label.all`, `line.all`, `box.all` return fresh arrays of active handles.
`indicator/strategy(max_labels_count/max_lines_count/max_boxes_count)` default50
per type, allowed1…500: oldest active object auto-deletes FIFO. Deterministic
creation IDs survive identical recalcs/reloads/replay prefixes. A var object's
setters update the same handle. Only revealed bars execute in replay.

Tables: `table.new(position, columns, rows, bgcolor)`, `table.cell`,
`cell_set_text`, `cell_set_bgcolor`, `set_bgcolor`, delete; nine position constants.
They are small canvas overlays, not DOM. Cell width/height/text-size presentation
options are accepted but the renderer uses compact fixed cells; not Pine pixel
layout parity. Text is plain canvas text. At most4 tables,100 cells/table,10 rows
or columns; table borders are not styled. All objects are culled/batched by style.
Line/box geometry renders below the price series, preserving candle visibility even
for opaque fills. Labels, box text and tables render afterwards, using this frame’s
recent candles, last-price band, tags, drawing zones and legends. Text tiles try
vertical offsets, one-slot horizontal nudges and measured ellipsis; when crowded,
text is suppressed without moving its data anchor. Tables try free corners.
Diagnostic rectangles include objectKind/id, text versus geometry role and layer;
geometry may legitimately intersect candles. Bounds remain registered for wallet
avoidance. No prior-frame protection snapshot is used for script text.

Additional quotas on top of the existing interpreter limits:100000 elements in
one array,200000 cumulative element allocations/run,10000 array references/run.
Operations charge length/shift/sort work; therefore the existing20000 steps/bar
may reject a large allocation **before** the nominal array-size cap. Array/object mutations inside request.security expressions are deliberately refused; use pure series/TA expressions there. No unbounded
copy/sort/loop runs outside Worker/main-thread limits. Object IDs are interpreter
owned; scripts cannot inspect constructors/prototypes or host properties.

## rc.41 smaller compatibility and realtime policy

Switch expressions and standalone switches support a selector or predicate
branches, a default or implicit na, with single-expression branches. Multi-statement
switch branches remain unsupported. String helpers: contains/startswith/endswith,
length/upper/lower/replace/split; split returns an array. `str.tostring` supports
format.mintick/percent/volume and # / #.## (fixed decimal places up to8);
`str.format` supports {0} and {0,number,#.##}; no arbitrary formatting language.
Strings remain≤256 characters. Color RGB/RGBA channels and transparency are
available; color.new replaces alpha. Dynamic object colors work; per-bar dynamic
plot metadata still does not. Extra TA: first-seeded EMA/MACD, highestbars,
lowestbars, correlation, SWMA, ALMA, BBW, Keltner, tr(handle_na); existing rolling
helpers, DMI/SAR parameter limits remain as above. This is not a promise of exact
Pine na handling for every existing registered TA implementation.

`varip` primitive values/primitive arrays use bounded, plain snapshots passed to
Worker/fallback on **existing passive live bar events only**. On same-bar live
updates varip retains the previous tick value; var is re-evaluated from history.
On the next bar the previous live value is committed. Historical/backfill events,
input/source edits, reload and timeframe/symbol changes reset tick snapshots.
Committed prior live-bar varip bindings are read-only during historical replays
inside a subsequent run (their settled value is used). This is a bounded snapshot
policy, not full Pine execution rollback across every side effect/branch or nested
reference graph. varip drawing handles/nested arrays are refused. Snapshots have
≤5000 bar records and≤200000 binding entries and share operation/element budgets.
Snapshot metadata barstate flags still have the limitations in the table above.

## Historical rc.41 self-written corpus — before and after

The rc.41 baseline40 fixtures were written for this project; no community scripts were copied.
Before this round, original20: **7 pass /12 partial /1 fail** (19 runnable).
After rc.41, same original20: **17 pass /2 partial /1 fail** (19 runnable).
All40: **35 pass /3 partial /2 fail** (38 runnable,95%; pass87.5%).
This small feature corpus is not a community-script success rate or Pine parity.

- Original partials: UTC-session VWAP; simplified strategy fill model.
- New partial: an isolated unused matrix statement is explicitly skipped.
- At rc.41, failures were library/import/UDT and a required map value tainting its dependent plot.
- New cases cover rolling array stats, sort/reference/copy, for-in, confirmed pivot
  labels, connected lines, supply boxes, mutable session lines, table, FIFO limits,
  var label, predicate switch, varip, strings/colors/random, rolling TA/Keltner,
  object arrays and generic constructors. Source bytes remain unchanged.

Run `node tools/check-pine-corpus.mjs`; results go to
`rc43-corpus-results.json` (current runner; override with LUMEN_CORPUS_RESULTS).
The pre-change comparison used the archived rc.41 corpus run.
For external browser checks: `npm start`, then
`LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev29-capture.mjs`.
Optional actual canvas probe: `node tools/dev29-perf.mjs` (100 measured draws
of500 labels+500 lines+500 boxes). Browser timings are not measured in the sandbox.

## rc.42 · references and methods (library diagnostics superseded below)

The compatible subset now has `type Name` with four-space typed fields and optional
expressions/defaults (omitted fields default na), `Name.new(...)` positional/named
arguments, declared-field reads and `obj.field := value`. Nested UDTs and
`array<UDT>` fields/references work. Objects share references; `obj.copy()` makes a
shallow copy, so nested references remain shared. `var` retains the reference
across bars. Reading a field on na or assigning the wrong field type is a positioned
error. Default expressions use the same interpreter budget and cannot emit plots,
orders, requests or alerts. UDTs are opaque handles, never JS objects accessible to
scripts. Constructor/copy references are run-local and recalculated from source.

`method update(Point self, float value) =>` uses the existing expression or indented
function body. The last expression or assignment is returned. Receiver/argument
types are checked at runtime. `self` is a declared receiver name, not the browser
self global (mapped to a private binding). Built-in forms such as `a.push(x)`,
`m.put(k,v)`, `matrix.get(r,c)`, `label.set_text(text)` via `id.set_text(text)` and
`str` operations on strings use explicit checked dispatch by opaque handle type.
User methods may have named arguments. Built-in method form currently uses
positional arguments; namespace calls keep their documented argument rules.
Method overloading with an ambiguous receiver is refused; recursive method/function
cycles are rejected conservatively. No arbitrary function/property dispatch exists.

Maps: `map.new<K,V>()`, put/get/contains/remove/size/clear/keys/values/copy/put_all.
K is a primitive int/float/bool/string/color (finite non-na numeric keys); V may be
a UDT/reference. Unknown get/remove returns na. Iteration arrays follow insertion
order; copies and put_all retain shallow reference values. Strings including
`__proto__` are ordinary Map keys and cannot affect host prototypes.

Matrices: `matrix.new<T>(rows,columns,initial)` (defaults0×0/na), get/set,
rows/columns, add_row/add_col, remove_row/remove_col, row/col arrays, fill, copy,
transpose, avg/min/max, sum and mult. `sum(m,scalar|matrix)` adds elementwise;
`mult(m,scalar)` scales elements, `mult(m,matrix)` is standard matrix multiplication
with matching inner dimensions. No separate Hadamard-product API is claimed.
`det` uses pivoted elimination on square matrices≤8×8. Numeric-only operations
reject non-numeric matrices. transpose/copy return new matrices; row/column changes
mutate the original reference. Indices and dimensions are checked before access.

Limits:32 UDTs,32 fields/type,8 generic-type nesting;10000 total allocated
array/map/matrix/UDT references/run. Arrays/matrices≤100000 elements; matrices≤1000
rows/columns; maps≤100000 entries (two element-budget cells per new entry).
All allocations share the existing200000 cumulative element budget,20000 steps/bar,
2million total steps and250ms cooperative deadline. Large nominal limits do not
bypass smaller step quotas. Methods share the existing32-function limit. varip
snapshots still accept only primitives/primitive arrays, not UDT/map/matrix graphs.
Typed scalar annotations outside UDTs/methods remain the existing mapped annotations,
not a full Pine static type checker. Deeply nested generic constructor combinations,
full Pine inheritance/method resolution and reference-valued security results are
not promised.

**Historical rc.42 boundary:** library/export/import were refused. rc.43 supersedes this restriction with the strictly local version registry described below.

## rc.42 · text priority and narrow tables

The current-frame text pass is ordered: key information > tables > labels (newer
first) > box text. Each accepted text tile reserves its rectangle before lower
priorities are placed, including across scripts. Scripts use deterministic registration
order, with newer labels first within each script. Tiles try flips/nudges/ellipsis;
exhausted candidates are hidden. Data anchors and under-price geometry do not move.

At plot/viewport width≤768, tables do not paint on the candle canvas. A compact
44px-minimum button strip is docked above/below the workspace according to the
position's vertical corner, with left/center/right chip alignment.
The strip is horizontally scrollable when multiple tables exist. Tap opens the
plain-text table dialog with close control; the existing mobile sheet manager
reserves space, caps height at55dvh and retains the price-area budget. Expanded/
collapsed state is saved per script and scope under `lumen.script.tables.v1:`.
Desktop tables retain their declared corner and avoid key information/other text.

## rc.42 corpus results (same source bytes for comparisons)

| Set | rc.41 before pass / partial / fail | rc.42 after pass / partial / fail |
| --- | --- | --- |
| Existing40 |35 /3 /2|37 /2 /1|
| New10, executed against rc.41 backup|1 /0 /9|8 /0 /2|
| All50|36 /3 /11|45 /2 /3|

The new overlap script compiled before, but its visual non-overlap property is a
separate renderer/browser assertion, not part of the compile/execute pass label.
At rc.42, remaining partials were UTC-day VWAP and simplified strategy fills. Its remaining failures were:
the original library/import fixture and the new library-export/import pair.
No community scripts were copied or scraped. This is not a community compatibility
rate. Baselines: `rc42-corpus-before-original40.json`,
`rc42-new-corpus-before.json`; after: `rc42-corpus-results.json`.

External capture: `LUMEN_DEMO_URL=http://127.0.0.1:4173 node tools/dev30-capture.mjs`
after `npm start`. Browser captures/performance are not run inside the sandbox.


## rc.43 · LOCAL libraries only

This remains a **Pine-inspired compatible SUBSET**, not full Pine, not affiliated
with TradingView. Most community scripts will not run unmodified.

```pine
//@version=6
library("Stats", overlay=true)
export type Point
    float value = 0.0
export twice(float x) => x * 2
export method add(Point self, float delta) =>
    self.value := self.value + delta
    self.value
```

Save with an explicit positive integer version in the editor (`保存为新版本`), or:

```js
await chart.scripts.libraries.save(source, {namespace:'local', version:1});
const key = chart.scripts.add(`//@version=6
indicator("Local stats", overlay=true)
import local/Stats/1 as stats
p = stats.Point.new(close)
plot(stats.twice(close))
plot(p.add(1))`);
await chart.scripts.ready();
```

`local` is a local namespace, **not an online account or author lookup**. Storage
is `lumen.libraries.v1:<chart indicator scope>` alongside existing scripts. Libraries
are visible only to that scope in this browser/origin. `namespace` and library
name are ASCII identifiers of1–64 characters. No fetch, XHR, dynamic import of
user code, account, server or publication occurs. Browser module loading for
Lumen itself is unrelated to a script's `import` statement.

- `library("Name", overlay=true/false)` exports functions, UDTs, and methods.
  Imports can call `alias.fn()` and `alias.Type.new()`; exported UDT methods use
  `value.method()`. Private helpers/types/globals are namespaced, not exports.
  Libraries cannot create plots, drawing objects, alerts or inputs. Library
  compilation validates definitions without adding a chart indicator.
- `import namespace/Name/1 as alias` pins the exact immutable version. A new save
  creates a strictly greater integer; deleted versions are not reused. Updating
  version2 never changes an importer of version1. The editor shows exports,
  stored versions, direct Used by dependents and jumps to imported versions.
- `libraries.list()` returns cloned records with exports and direct `usedBy`
  keys. `libraries.remove('local/Stats/1')` returns a warning and dependent keys
  instead of deleting a used version. Explicit `{force:true}` confirms deletion.
  Existing computed snapshots remain until recompile; reload reports the missing
  version. Library edits never silently re-pin importing scripts.
- Missing version errors list available versions and a save-locally suggestion.
  Unknown exports list available exports. Cycles report the complete local path.
  Importer diagnostics use original positions; imported compile diagnostics include
  library identity and its source position at the originating import statement.
- The linker scans tokens, never strings/comments as code, then uses the same AST
  compiler/interpreter and Worker. All imported operations, arrays, objects and
  loops count against the caller's existing quotas. No second sandbox or JS
  evaluation. Maximum import depth8; imported and combined source each≤16,384
  characters, with the existing combined token/AST/function/step/time limits still
  applying. Up to128 saved versions and2MiB local registry storage per scope;
  limits fail explicitly. These are finite client resource budgets, not full Pine.
- `scripts.export(key)` remains plain original source. Explicit
  `scripts.export(key,{includeLibraries:true})` returns version1 JSON with the
  source, inputs and transitive pinned dependencies. `await scripts.import(json)`
  validates it and merges identical versions; conflicting pins are rejected.
  The editor provides `导出含库依赖 JSON` and local `.json` file import. Files are
  never uploaded. Dependencies are not silently included in ordinary source export.

### Corpus audit

Original50 before rc.43:45 pass/2 partial/3 fail. Failures:19 library/import declarations unsupported;46 library export unsupported;
47 library import unsupported. Partial06 is UTC-day VWAP versus exchange sessions; partial10 is
simplified next-open/SL-first strategy fills. Those documented differences remain.

Original50 after:47 pass/2 partial/1 fail. Fixture46 now validates a library;
47 runs using an explicit local `tester/LocalStats/1` registry fixture. Fixture19
still fails honestly (invalid identifier and no locally saved dependency), not
because the runtime fetches anything. None of the original50 sources was rewritten.
New6 original library fixtures:4 pass/0 partial/2 expected fail (missing pinned
version and cycle). Total56:51 pass/2 partial/3 fail. The manifest carries explicit
local registry fixtures; tests never auto-fetch dependencies. “Fail” remains
reported as fail even when it is the correct diagnostic for an intentional case.

Remaining gaps: remote/Pine published libraries, library re-exports/overloaded
exports, namespace-qualified standalone calls to exported methods (use receiver
syntax), full Pine typing/qualifiers, polyline/chart.point, unsupported request.*,
exchange-session/realtime execution equivalence. Local libraries do not make the
subset compatible with arbitrary TradingView/community scripts.
