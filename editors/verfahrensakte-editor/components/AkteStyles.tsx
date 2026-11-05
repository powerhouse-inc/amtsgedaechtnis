/**
 * Styles for the Akte: paper sheets in a pale "Aktendeckel" folder, Blatt
 * numbering, rubber-stamp seals in stamp blue, the hash chain as stitching.
 * Scoped under .ag-akte so it can live inside Connect and on the Bühne.
 */
export const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&display=swap";

export function AkteStyles() {
  return (
    <>
      <link rel="stylesheet" href={FONT_HREF} />
      <style>{CSS}</style>
    </>
  );
}

const CSS = `
.ag-akte {
  --ag-folder: #cfdcc9;
  --ag-folder-edge: #a9bda2;
  --ag-paper: #ffffff;
  --ag-ink: #1e252b;
  --ag-ink-soft: #5a646c;
  --ag-rule: #e3e6e1;
  --ag-stamp: #2b4c9b;
  --ag-stamp-soft: rgba(43, 76, 155, 0.08);
  --ag-red: #b3261e;
  --ag-ok: #2e6b3a;
  font-family: "Source Serif 4", Georgia, serif;
  color: var(--ag-ink);
  background: var(--ag-folder);
  border: 1px solid var(--ag-folder-edge);
  border-radius: 3px 14px 3px 3px;
  padding: 22px 22px 28px;
  position: relative;
  font-size: 15px;
  line-height: 1.5;
}
.ag-akte * { box-sizing: border-box; }
.ag-akte .ag-deckel {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 24px;
  align-items: end;
  padding: 2px 4px 16px;
}
.ag-akte .ag-az {
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  font-weight: 700;
  font-size: 26px;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
}
.ag-akte .ag-vorhaben { font-size: 17px; color: var(--ag-ink-soft); grid-column: 1; }
.ag-akte .ag-status {
  grid-column: 2; grid-row: 1 / span 2;
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  text-align: right; font-size: 14px; color: var(--ag-ink-soft);
}
.ag-akte .ag-status strong { display: block; color: var(--ag-ink); font-size: 16px; }
.ag-akte .ag-kette {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 6px;
  font-size: 13px; padding: 2px 8px; border-radius: 999px;
  border: 1px solid currentColor;
}
.ag-akte .ag-kette.ok { color: var(--ag-ok); }
.ag-akte .ag-kette.bad { color: var(--ag-red); }

.ag-akte .ag-blaetter { display: flex; flex-direction: column; gap: 0; }
.ag-akte .ag-blatt {
  background: var(--ag-paper);
  border: 1px solid #d9ddd6;
  box-shadow: 0 1px 0 #c3ccc0, 0 2px 0 #e9eee6;
  padding: 16px 20px 16px 64px;
  position: relative;
  margin-bottom: 18px;
}
.ag-akte .ag-blatt::before {
  content: "Bl. " attr(data-blatt);
}
.ag-akte:lang(en) .ag-blatt::before {
  content: "p. " attr(data-blatt);
}
.ag-akte .ag-blatt::before {
  position: absolute; left: 14px; top: 16px;
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  font-size: 12px; color: var(--ag-ink-soft);
  font-variant-numeric: tabular-nums;
}
/* the hash chain: stitching from one sheet to the next */
.ag-akte .ag-blatt.ag-glied + .ag-blatt.ag-glied::after {
  content: "";
  position: absolute; left: 34px; top: -19px; height: 18px;
  border-left: 2px dashed var(--ag-stamp);
}
.ag-akte .ag-blatt h3 {
  margin: 0 0 6px; font-size: 17px; font-weight: 600;
}
.ag-akte .ag-meta {
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  font-size: 13.5px; color: var(--ag-ink-soft);
}
.ag-akte .ag-meta b { color: var(--ag-ink); font-weight: 700; }
.ag-akte dl.ag-felder {
  display: grid; grid-template-columns: max-content 1fr; gap: 2px 14px; margin: 10px 0 0;
  font-size: 14px;
}
.ag-akte dl.ag-felder dt { color: var(--ag-ink-soft); }
.ag-akte dl.ag-felder dd { margin: 0; }
.ag-akte dl.ag-felder .neu { background: #fff4c2; }
.ag-akte .ag-regel {
  margin-top: 10px; padding: 8px 12px; border-left: 3px solid var(--ag-stamp);
  background: var(--ag-stamp-soft); font-size: 14px;
}
.ag-akte .ag-begruendung { font-style: italic; margin: 8px 0 0; }
.ag-akte details { margin-top: 10px; }
.ag-akte summary {
  cursor: pointer; font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  font-size: 13.5px; color: var(--ag-stamp);
}
.ag-akte summary:focus-visible, .ag-akte button:focus-visible {
  outline: 2px solid var(--ag-stamp); outline-offset: 2px;
}
.ag-akte .ag-hash {
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  font-variant-numeric: tabular-nums; font-size: 12.5px; color: var(--ag-ink-soft);
  margin-top: 10px; word-break: break-all;
}

/* the rubber stamp */
.ag-akte .ag-stempel {
  position: absolute; right: 18px; top: 14px;
  width: 132px; padding: 8px 6px 7px;
  border: 3px double var(--ag-stamp); border-radius: 10px;
  color: var(--ag-stamp); text-align: center;
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
  transform: rotate(-4deg);
  opacity: 0.92;
  mix-blend-mode: multiply;
}
.ag-akte .ag-stempel .wort { font-weight: 700; font-size: 17px; line-height: 1.1; }
.ag-akte .ag-stempel .wer { font-size: 11.5px; line-height: 1.25; margin-top: 3px; }
.ag-akte .ag-stempel.abgelehnt { border-color: var(--ag-red); color: var(--ag-red); transform: rotate(3deg); }
.ag-akte .ag-blatt.mit-stempel { padding-right: 168px; min-height: 120px; }
.ag-akte .ag-vieraugen { color: var(--ag-ok); }
.ag-akte .ag-vieraugen.nein { color: var(--ag-red); font-weight: 700; }

.ag-akte .ag-vermerk {
  border: 2px solid var(--ag-red); background: #fff;
}
.ag-akte .ag-vermerk h3 { color: var(--ag-red); }

.ag-akte table.ag-protokoll {
  width: 100%; border-collapse: collapse; font-size: 13px;
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
}
.ag-akte table.ag-protokoll td { padding: 3px 6px; border-top: 1px solid var(--ag-rule); vertical-align: top; }
.ag-akte table.ag-protokoll td.pos { color: var(--ag-ink-soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ag-akte .ag-leer { padding: 28px; text-align: center; color: var(--ag-ink-soft); font-style: italic; }

@media (prefers-reduced-motion: no-preference) {
  .ag-akte .ag-blatt.ag-frisch { animation: ag-einlegen 420ms ease-out; }
  .ag-akte .ag-stempel.ag-frisch { animation: ag-stempeln 380ms cubic-bezier(.2,1.6,.4,1); }
}
@keyframes ag-einlegen { from { transform: translateY(-10px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes ag-stempeln { from { transform: rotate(-4deg) scale(1.5); opacity: 0; } to { transform: rotate(-4deg) scale(1); opacity: .92; } }
@media print {
  .ag-akte { background: #fff; border: 0; padding: 0; }
  .ag-akte details { display: none; }
}
`;
