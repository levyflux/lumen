# Keyboard access and contrast

[简体中文](accessibility.zh-CN.md)

Tab and Shift+Tab move through toolbar controls. Enter opens the focused indicator picker, chart settings or drawing group. In the picker, arrow keys move within tabs and the catalog. Home and End reach their endpoints. Escape returns from the drawing menu to its group button. Selecting a tool moves focus to the canvas for placement. Chart settings keep Tab inside the modal. Escape also closes the layout dialog and the paper trading ticket. On mobile, the sheet handle accepts Up and Down to resize and Escape to dismiss.

With chart focus, press Ctrl+K or ⌘K to search. Use Up and Down to select a result, Enter to run it, or Escape to dismiss the dialog. Search respects the current wallet and trade-side filters. Alt+Enter toggles the lower panes without changing which studies are selected. The standalone history slider accepts Left and Right to move by one bar.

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
| ink / panel | #e6ecf5 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 15.897 |
| muted / raised | #9aa9bf / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 6.130 |
| axis / panel | #9aa9bf / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 4.5 | 7.914 |
| up / panel | #22c8a0 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 4.5 | 8.845 |
| down / panel | #ff6679 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 4.5 | 6.679 |
| price-label-ink / up | #0b0e11 / #22c8a0 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 9.066 |
| price-label-ink / down | #0b0e11 / #ff6679 | a/dark/default, b/dark/default, c/dark/default | 4.5 | 6.846 |
| accent / panel | #8bb5ff / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.127 |
| accent / raised | #8bb5ff / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 7.071 |
| line-strong / raised | #ffffff57 / #202938 | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.021 |
| line-strong / panel | #ffffff57 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 3.100 |
| up / panel | #22c8a0 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 3 | 8.845 |
| down / panel | #ff6679 / #0d111a | a/dark/default, b/dark/default, c/dark/default | 3 | 6.679 |
| study-1 / panel | #7cc4ff / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 10.067 |
| study-2 / panel | #a8afe4 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 8.917 |
| study-3 / panel | #95c5b7 / #0d111a | a/dark/default, a/dark/accessible, b/dark/default, b/dark/accessible, c/dark/default, c/dark/accessible | 3 | 9.844 |
| study-4 / panel | #c7a2db / #0d111a | a/dark/default, a/dark/accessible | 3 | 8.649 |
| study-5 / panel | #a6bd77 / #0d111a | a/dark/default, a/dark/accessible | 3 | 9.141 |
| up / panel | #4c9aff / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.630 |
| down / panel | #f5a524 / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 9.252 |
| price-label-ink / up | #0b0e11 / #4c9aff | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 6.795 |
| price-label-ink / down | #0b0e11 / #f5a524 | a/dark/accessible, b/dark/accessible, c/dark/accessible | 4.5 | 9.483 |
| up / panel | #4c9aff / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 6.630 |
| down / panel | #f5a524 / #0d111a | a/dark/accessible, b/dark/accessible, c/dark/accessible | 3 | 9.252 |
| study-4 / panel | #8a536f / #ffffff | b/light/default, b/light/accessible | 3 | 5.920 |
| study-5 / panel | #586b14 / #ffffff | b/light/default, b/light/accessible | 3 | 5.952 |
| study-4 / panel | #efaed0 / #0d111a | b/dark/default, b/dark/accessible | 3 | 10.462 |
| study-5 / panel | #cfce78 / #0d111a | b/dark/default, b/dark/accessible | 3 | 11.466 |
| study-4 / panel | #825486 / #ffffff | c/light/default, c/light/accessible | 3 | 5.896 |
| study-5 / panel | #526d1b / #ffffff | c/light/default, c/light/accessible | 3 | 5.895 |
| study-4 / panel | #dda4e8 / #0d111a | c/dark/default, c/dark/accessible | 3 | 9.485 |
| study-5 / panel | #b4d47a / #0d111a | c/dark/default, c/dark/accessible | 3 | 11.364 |

Regenerate the table with `node tools/contrast-report.mjs --table`. Run the keyboard and reduced-motion checks against a local checkout with `npm start` and, in another terminal, `node tools/a11y-browser.mjs`. The script writes its observations to `a11y-browser-results.json`.

Verify screen reader announcements, OS forced colors, zoom and clipping, custom palettes and touch accuracy on target devices. These token measurements cover only the listed pairs.
