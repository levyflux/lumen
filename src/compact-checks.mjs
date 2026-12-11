// Shared shadow/light-DOM rule: appearance:none avoids the white native unchecked
// square while retaining native checkbox/radio semantics and keyboard behavior.
export const compactChecksCSS=`
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input:is([type=checkbox],[type=radio]){appearance:none!important;-webkit-appearance:none!important;accent-color:var(--accent,#2962ff)!important;display:inline-grid!important;place-content:center!important;width:20px!important;height:20px!important;min-width:20px!important;min-height:20px!important;max-width:20px!important;max-height:20px!important;flex:0 0 20px!important;box-sizing:border-box!important;padding:0!important;margin:0!important;align-self:center!important;border:1px solid var(--muted,#6b7784)!important;border-radius:4px!important;background:var(--raised,#20262e)!important;box-shadow:none!important;vertical-align:middle;cursor:pointer}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input:is([type=checkbox],[type=radio])::after{content:'';width:12px;height:12px;background:#fff;transform:scale(0);clip-path:polygon(10% 50%,35% 75%,90% 15%,100% 25%,36% 94%,0 60%)}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input:is([type=checkbox],[type=radio]):checked{background:var(--accent,#2962ff)!important;border-color:var(--accent,#2962ff)!important}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input:is([type=checkbox],[type=radio]):checked::after{transform:scale(1)}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input[type=radio]{border-radius:50%!important}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input[type=radio]::after{width:8px;height:8px;clip-path:none;border-radius:50%}
:where(.chart-first,.lumen-workspace,.lumen-layout,.lumen-mobile-sheet,.lumen-backtest-panel) input:is([type=checkbox],[type=radio]):focus-visible{outline:2px solid var(--accent)!important;outline-offset:2px}
`;
