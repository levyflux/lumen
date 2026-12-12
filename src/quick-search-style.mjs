export const quickSearchCSS=`
.quick-dialog {
  box-sizing:border-box; width:min(592px,calc(100vw - 24px)); max-height:min(508px,80dvh);
  max-width:none; margin:max(10dvh,calc(50dvh - 254px)) auto auto; padding:0; overflow:hidden;
  color:var(--ink); background:var(--chrome); font:13px/1.4 var(--sans);
  border:1px solid color-mix(in srgb,var(--muted) 36%,transparent); border-radius:12px;
  box-shadow:0 18px 72px #0005; font-variant-numeric:tabular-nums;
}
.quick-dialog[open] { display:flex; flex-direction:column; }
.quick-dialog::backdrop { background:#03081280; }
.quick-dialog header,.quick-dialog footer,.quick-filters,.quick-dialog [role=option] { display:flex; align-items:center; gap:10px; }
.quick-dialog header { flex:none; gap:12px; padding:10px 16px; border-bottom:1px solid var(--line); color:var(--muted); }
.quick-dialog header>svg { color:var(--accent); width:20px; height:20px; }
.quick-dialog header input[type=text] { min-width:0; flex:1; font-size:16px; background:transparent; border:0; padding:0; color:var(--ink); outline:none; }
.quick-dialog input::placeholder { color:var(--muted); }
.quick-dialog header:focus-within { border-color:var(--accent); }
.quick-dialog button { display:flex; align-items:center; justify-content:center; flex:none; min-height:30px; padding:4px 10px; border-radius:6px; font-size:12px; color:var(--muted); background:none; border:0; }
.quick-dialog button:hover { background:var(--raised); color:var(--ink); }
.quick-dialog header button { width:32px; padding:4px; }
.quick-dialog button[aria-pressed=true] { background:var(--accent-bg); color:var(--accent); }
.quick-filters { flex:none; padding:10px 12px; gap:4px; overflow:auto; scrollbar-width:none; }
#quick-results { min-height:0; overflow:auto; overscroll-behavior:contain; padding:0 8px 8px; scrollbar-width:thin; scrollbar-color:var(--chip) transparent; }
.quick-dialog [role=option] { padding:0 12px; min-height:44px; border-radius:6px; cursor:pointer; gap:12px; }
.quick-dialog [aria-selected=true] { background:var(--accent-bg); }
.quick-dialog [role=option]>svg { flex:none; color:var(--muted); }
.quick-dialog [aria-selected=true]>svg { color:var(--accent); }
.quick-dialog strong { min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-weight:550; }
.quick-dialog strong span { color:var(--muted); margin-left:12px; font-weight:400; }
.quick-dialog small { margin-left:auto; font-size:12px; white-space:nowrap; }
.quick-dialog small:not([class]),.quick-dialog footer,.quick-dialog p { color:var(--muted); }
.quick-dialog p { margin:auto; text-align:center; padding:24px; }
.quick-dialog footer { flex:none; margin-top:auto; border-top:1px solid var(--line); padding:10px 16px; gap:8px; font-size:12px; }
.quick-dialog footer kbd:last-of-type { margin-left:auto; }
.quick-dialog kbd { padding:1px 6px; border-radius:4px; border:1px solid var(--line); background:var(--raised); font:12px var(--sans); }
@media (max-width:600px) {
 .quick-dialog header { padding:4px 10px; gap:6px; }
 .quick-dialog header input[type=text] { font-size:16px; }
 .quick-dialog button { min-height:40px; }
 .quick-filters { padding:4px 8px; }
 .quick-dialog footer { display:none; }
 .quick-dialog [role=option] { gap:8px; padding:0 8px; }
 .quick-dialog strong span { display:block; margin:0; font-size:11px; overflow:hidden; text-overflow:ellipsis; }
}`;
