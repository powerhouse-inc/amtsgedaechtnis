/**
 * The Bühne: a desk in "Bundesgrau", the engine on the left in cool
 * technical grey, the Akte on the right. On deletion the engine side becomes
 * an empty dashed outline — the one orchestrated moment.
 */
export function StageStyles() {
  return <style>{CSS}</style>;
}

const CSS = `
.bn-buehne {
  --bn-desk: #46525b;
  --bn-desk-hi: #56636d;
  --bn-panel: #eef1f3;
  --bn-ink: #1e252b;
  --bn-ink-soft: #5a646c;
  --bn-line: #c9d0d5;
  --bn-stamp: #2b4c9b;
  --bn-red: #b3261e;
  --bn-ok: #2e6b3a;
  position: fixed; inset: 0; overflow: auto;
  display: flex; flex-direction: column;
  background: var(--bn-desk);
  color: var(--bn-ink);
  font-family: "Atkinson Hyperlegible", system-ui, sans-serif;
}
.bn-buehne * { box-sizing: border-box; }
.bn-buehne button { font: inherit; cursor: pointer; }
.bn-buehne button:focus-visible, .bn-buehne a:focus-visible { outline: 3px solid #f2c94c; outline-offset: 2px; }

.bn-kopf {
  display: flex; align-items: center; gap: 18px;
  padding: 14px 24px; color: #fff; flex-wrap: wrap;
}
.bn-marke { display: flex; flex-direction: column; flex: 0 1 auto; max-width: 250px; }
.bn-marke strong { font-size: 22px; letter-spacing: 0.01em; }
.bn-marke span { font-size: 14px; color: #d3dade; }
.bn-beats { display: flex; gap: 6px; flex: 1; flex-wrap: wrap; min-width: 0; }
@media (min-width: 1500px) { .bn-beats { flex-wrap: nowrap; } .bn-beat { flex: 0 1 auto; min-width: 0; } }
.bn-beat {
  display: flex; align-items: center; gap: 10px; text-align: left;
  background: var(--bn-desk-hi); color: #e6ebee; border: 1px solid #6b7882;
  border-radius: 6px; padding: 7px 10px 7px 8px; min-width: 120px; line-height: 1.25;
}
.bn-beat small { display: block; font-size: 12px; color: #b9c3c9; }
.bn-beat-nr {
  width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center;
  border: 1px solid currentColor; font-size: 13px; flex: none;
}
.bn-beat.naechster { background: #fff; color: var(--bn-ink); border-color: #fff; }
.bn-beat.naechster small { color: var(--bn-ink-soft); }
.bn-beat.erledigt { opacity: 0.55; }
.bn-beat.erledigt .bn-beat-nr { background: #e6ebee; color: var(--bn-desk); }
.bn-beat:disabled:not(.naechster) { cursor: default; }
.bn-neu { background: transparent; color: #fff; border: 1px solid #8996a0; border-radius: 6px; padding: 7px 12px; }
.bn-sprache { display: flex; border: 1px solid #8996a0; border-radius: 6px; overflow: hidden; }
.bn-sprache button { background: transparent; color: #d3dade; border: 0; padding: 7px 10px; font-size: 14px; }
.bn-sprache button.aktiv { background: #fff; color: var(--bn-ink); font-weight: 700; }
.bn-fehlerband { background: var(--bn-red); color: #fff; padding: 8px 24px; }

.bn-split, .bn-start { flex: 1; }
.bn-ticker { position: sticky; bottom: 0; }
.bn-split {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 20px; padding: 4px 24px 20px; min-height: 0;
}
@media (max-width: 1100px) { .bn-split { grid-template-columns: 1fr; } }
.bn-seite { min-width: 0; display: flex; flex-direction: column; }
.bn-seite h2 {
  margin: 0 0 10px; color: #fff; font-size: 20px; font-weight: 700;
  display: flex; align-items: baseline; gap: 12px;
}
.bn-seite h2 span { font-size: 14px; font-weight: 400; color: #c9d2d7; }
.bn-links > *:not(h2) { background: var(--bn-panel); border-radius: 6px; padding: 18px; flex: 1; }
.bn-rechts { position: relative; }
.bn-akte-scroll { flex: 1; min-height: 0; overflow: auto; max-height: calc(100vh - 190px); border-radius: 3px 14px 3px 3px; }
.bn-akte-scroll .ag-blatt { padding-top: 12px; padding-bottom: 12px; margin-bottom: 14px; }

.bn-engine-kopf { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
.bn-key { font-variant-numeric: tabular-nums; color: var(--bn-ink-soft); }
.bn-chip { font-weight: 700; padding: 2px 10px; border-radius: 4px; background: #dfe5e9; }
.bn-chip-active { background: #dbe7fb; color: #1d4ed8; }
.bn-chip-completed { background: #dcefe0; color: var(--bn-ok); }
.bn-elemente { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.bn-el {
  display: grid; grid-template-columns: 1fr auto auto; gap: 2px 12px; align-items: baseline;
  background: #fff; border: 1px solid var(--bn-line); border-left: 4px solid #9aa6ae;
  padding: 8px 12px; border-radius: 4px;
}
.bn-el-active { border-left-color: #1d4ed8; }
.bn-el-completed { border-left-color: var(--bn-ok); }
.bn-el-name { font-weight: 700; }
.bn-el-typ, .bn-el-state { font-size: 13px; color: var(--bn-ink-soft); }
.bn-el-task { grid-column: 1 / -1; font-size: 13px; color: var(--bn-ink-soft); }
.bn-operate { display: inline-block; margin-top: 14px; color: var(--bn-stamp); font-weight: 700; }
.bn-hinweis { color: var(--bn-ink-soft); }
.bn-fehler { color: var(--bn-red); }

/* the void: what the engine has left */
.bn-links.bn-vergessen > *:not(h2), .bn-void-laeuft { background: transparent !important; }
.bn-void {
  border: 3px dashed #9aa6ae; border-radius: 6px; color: #e6ebee;
  display: flex; flex-direction: column; justify-content: center; gap: 18px;
  padding: 40px !important; min-height: 420px;
}
.bn-void-code { font-size: 120px; line-height: 1; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; }
.bn-void-satz { font-size: 22px; margin: 0; }
.bn-void blockquote {
  margin: 0; font-family: "Source Serif 4", Georgia, serif; font-size: 22px; font-style: italic; color: #fff;
}
.bn-void cite { display: block; font-family: "Atkinson Hyperlegible", system-ui, sans-serif; font-style: normal; font-size: 13px; color: #c9d2d7; margin-top: 4px; }
.bn-void .bn-operate { color: #fff; }
@media (prefers-reduced-motion: no-preference) {
  .bn-void { animation: bn-vergehen 900ms ease-out; }
}
@keyframes bn-vergehen {
  from { background: var(--bn-panel); border-color: transparent; color: var(--bn-ink); }
  to { background: transparent; }
}

.bn-anfrage {
  position: absolute; z-index: 5; inset: 44px 0 auto 0;
  background: #fff; border: 3px solid var(--bn-stamp); border-radius: 6px;
  padding: 22px 26px; font-family: "Source Serif 4", Georgia, serif; font-size: 17px;
  box-shadow: 0 18px 40px rgba(20, 28, 34, 0.45);
}
.bn-anfrage-frage { font-size: 21px; font-weight: 600; margin: 0 0 12px; }
.bn-anfrage ol { padding-left: 22px; margin: 0 0 12px; }
.bn-anfrage li { margin-bottom: 6px; }
.bn-anfrage-fuss { font-family: "Atkinson Hyperlegible", system-ui, sans-serif; font-size: 13px; color: var(--bn-ink-soft); }
.bn-anfrage button { border: 1px solid var(--bn-stamp); background: #fff; color: var(--bn-stamp); border-radius: 4px; padding: 4px 12px; }

.bn-ticker {
  display: flex; gap: 22px; align-items: baseline; overflow: hidden; white-space: nowrap;
  background: #2f383f; color: #d6dde2; padding: 9px 24px; font-size: 13.5px;
}
.bn-ticker-titel { color: #fff; font-weight: 700; flex: none; }
.bn-ticker-ev .bn-key { color: #9fb0bb; }
.bn-ticker-leer { color: #9fb0bb; }

.bn-start {
  display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 48px;
  padding: 40px 48px; color: #fff; align-items: start;
}
@media (max-width: 1000px) { .bn-start { grid-template-columns: 1fr; padding: 24px 16px; } }
.bn-start h1 { font-family: "Source Serif 4", Georgia, serif; font-size: 52px; line-height: 1.08; margin: 0 0 20px; max-width: 16ch; }
.bn-start-text p { font-size: 19px; line-height: 1.55; max-width: 60ch; color: #e3e8eb; }
.bn-taste { color: #c9d2d7 !important; font-size: 15px !important; }
.bn-start-akten h2 { font-size: 18px; margin: 6px 0 12px; }
.bn-start-akten ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
.bn-start-akten li button {
  width: 100%; display: flex; justify-content: space-between; gap: 12px; text-align: left;
  background: #cfdcc9; color: var(--bn-ink); border: 0; border-radius: 3px 10px 3px 3px; padding: 10px 14px;
}
`;
