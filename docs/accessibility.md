# Keyboard access and contrast

[简体中文](accessibility.zh-CN.md)

Tab and Shift+Tab move through toolbar controls. Enter opens the focused indicator picker, chart settings or drawing group. In the picker, arrow keys move within tabs and the catalog. Home and End reach their endpoints. Escape returns from the drawing menu to its group button. Selecting a tool moves focus to the canvas for placement. Chart settings keep Tab inside the modal. Escape also closes the layout dialog and the paper trading ticket. On mobile, the sheet handle accepts Up and Down to resize and Escape to dismiss.

Workspace keyboard focus rings use a 2 CSS px accent outline. Mobile drawing groups and sheet buttons target a height of 44 CSS px. Dense toolbars, markers and drawing handles still need testing at the host's actual size for hit area, spacing and clipped focus rings. Precise keyboard-only placement of every drawing tool has not been verified.

With reduced motion enabled, chart effects and numeric price tints skip animation, animated panels suppress transitions and a ringing alert keeps a steady tab title. Sound and vibration follow the alert settings. Data updates and resizing still redraw the canvas.

## Default color contrast

The table covers three workspace styles, both schemes and both candle palettes. Each scheme defines its own panel and chart colors. Translucent foregrounds are composited on the listed surface before calculating relative luminance. Decisions use unrounded ratios. Text requires 4.5:1; essential graphical marks and control boundaries require 3:1. The stronger border identifies fields and bordered actions. Decorative rails, panel dividers and the chart grid use their own quieter tokens.

| Foreground / surface | Colors | Theme / scheme / palette | Required | Measured |
|---|---|---|---:|---:|
| ink / panel | #172334 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 15.832 |
| muted / raised | #46576a / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 6.596 |
| axis / panel | #46576a / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 4.5 | 7.416 |
| up / panel | #00765d / #ffffff | a/light/default, b/light/default, c/light/default | 4.5 | 5.601 |
| down / panel | #b52c3c / #ffffff | a/light/default, b/light/default, c/light/default | 4.5 | 6.194 |
| price-label-ink / up | #ffffff / #00765d | a/light/default, b/light/default, c/light/default | 4.5 | 5.601 |
| price-label-ink / down | #ffffff / #b52c3c | a/light/default, b/light/default, c/light/default | 4.5 | 6.194 |
| accent / panel | #24599d / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 7.021 |
| accent / raised | #24599d / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.246 |
| line-strong / raised | #768493 / #eef2f7 | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 3.401 |
| line-strong / panel | #768493 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 3.824 |
| up / panel | #00765d / #ffffff | a/light/default, b/light/default, c/light/default | 3 | 5.601 |
| down / panel | #b52c3c / #ffffff | a/light/default, b/light/default, c/light/default | 3 | 6.194 |
| study-1 / panel | #156598 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.275 |
| study-2 / panel | #625292 / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 6.685 |
| study-3 / panel | #39725e / #ffffff | a/light/default, a/light/accessible, b/light/default, b/light/accessible, c/light/default, c/light/accessible | 3 | 5.611 |
| study-4 / panel | #7a5784 / #ffffff | a/light/default, a/light/accessible | 3 | 5.959 |
| study-5 / panel | #576c11 / #ffffff | a/light/default, a/light/accessible | 3 | 5.902 |
| up / panel | #195c92 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 7.030 |
| down / panel | #854b00 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 6.991 |
| price-label-ink / up | #ffffff / #195c92 | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 7.030 |
| price-label-ink / down | #ffffff / #854b00 | a/light/accessible, b/light/accessible, c/light/accessible | 4.5 | 6.991 |
| up / panel | #195c92 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 3 | 7.030 |
| down / panel | #854b00 / #ffffff | a/light/accessible, b/light/accessible, c/light/accessible | 3 | 6.991 |
| ink / panel | #d1d4dc / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 12.070 |
| muted / raised | #9598a1 / #242832 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 5.113 |
| axis / panel | #9598a1 / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 6.208 |
| up / panel | #089981 / #131722 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 5.015 |
| down / panel | #f23645 / #131722 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 4.593 |
| price-label-ink / up | #0b0e11 / #089981 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 5.422 |
| price-label-ink / down | #0b0e11 / #f23645 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 4.966 |
| accent / panel | #5b9cff / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 6.515 |
| accent / raised | #5b9cff / #242832 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 5.366 |
| line-strong / raised | #ffffff57 / #242832 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.033 |
| line-strong / panel | #ffffff57 / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.124 |
| up / panel | #089981 / #131722 | a/dark/default, b/dark/default, c/dark/default | 3 | 5.015 |
| down / panel | #f23645 / #131722 | a/dark/default, b/dark/default, c/dark/default | 3 | 4.593 |
| study-1 / panel | #7cc4ff / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.543 |
| study-2 / panel | #a8afe4 / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 8.452 |
| study-3 / panel | #95c5b7 / #131722 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.331 |
| study-4 / panel | #c7a2db / #131722 | a/dark/default, a/dark/accessible | 3 | 8.198 |
| study-5 / panel | #a6bd77 / #131722 | a/dark/default, a/dark/accessible | 3 | 8.665 |
| up / panel | #4c9aff / #131722 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.284 |
| down / panel | #f5a524 / #131722 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 8.770 |
| price-label-ink / up | #0b0e11 / #4c9aff | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.795 |
| price-label-ink / down | #0b0e11 / #f5a524 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 9.483 |
| up / panel | #4c9aff / #131722 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 6.284 |
| down / panel | #f5a524 / #131722 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 8.770 |
| study-4 / panel | #8a536f / #ffffff | b/light/default, b/light/accessible | 3 | 5.920 |
| study-5 / panel | #586b14 / #ffffff | b/light/default, b/light/accessible | 3 | 5.952 |
| study-4 / panel | #efaed0 / #131722 | b/dark/default, b/dark/accessible | 3 | 9.916 |
| study-5 / panel | #cfce78 / #131722 | b/dark/default, b/dark/accessible | 3 | 10.869 |
| study-4 / panel | #825486 / #ffffff | c/light/default, c/light/accessible | 3 | 5.896 |
| study-5 / panel | #526d1b / #ffffff | c/light/default, c/light/accessible | 3 | 5.895 |
| study-4 / panel | #dda4e8 / #131722 | c/dark/default, c/dark/accessible | 3 | 8.991 |
| study-5 / panel | #b4d47a / #131722 | c/dark/default, c/dark/accessible | 3 | 10.772 |

Regenerate the table with `node tools/contrast-report.mjs --table`. Run the keyboard and reduced-motion checks against a local checkout with `npm start` and, in another terminal, `node tools/a11y-browser.mjs`. The script writes its observations to `a11y-browser-results.json`.

Verify screen reader announcements, OS forced colors, zoom and clipping, custom palettes and touch accuracy on target devices. These token measurements cover only the listed pairs.
