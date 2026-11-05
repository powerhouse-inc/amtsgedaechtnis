import { DocumentToolbar } from "@powerhousedao/design-system/connect";
import type { EditorProps } from "document-model";
import type {
  VerfahrensakteAction,
  VerfahrensakteDocument,
} from "document-models/verfahrensakte";
import { AkteStyles } from "./components/AkteStyles.js";
import { AkteView } from "./components/AkteView.js";
import { pruefantwort } from "./lib/akte-view.js";
import type { Lang } from "./lib/i18n.js";

/** The editor follows the browser: German for de-*, English otherwise. */
const browserLang = (): Lang =>
  typeof navigator !== "undefined" && !navigator.language.startsWith("de")
    ? "en"
    : "de";

/**
 * The Verfahrensakte, read-only: every operation comes from the Zeebe
 * exporter. Officials decide in Camunda; the Akte keeps the record.
 */
export default function Editor({
  document,
}: EditorProps<VerfahrensakteDocument, VerfahrensakteAction>) {
  const state = document.state.global;
  const lang = browserLang();
  const de = lang === "de";
  return (
    <div className="mx-auto max-w-4xl bg-background p-6">
      <DocumentToolbar document={document} />
      <AkteStyles />
      <div style={{ marginTop: 16 }}>
        <AkteView state={state} lang={lang} />
      </div>
      {state.entscheidungen.length > 0 && (
        <section
          className="ag-akte"
          style={{ marginTop: 16, background: "#fff" }}
          aria-label={de ? "Prüfbericht" : "Audit report"}
        >
          <h3 style={{ marginTop: 0 }}>
            {de
              ? `Prüfbericht: Wer hat ${state.aktenzeichen ?? "diesen Vorgang"} entschieden?`
              : `Audit report: who decided ${state.aktenzeichen ?? "this case"}?`}
          </h3>
          <ol>
            {pruefantwort(state, lang).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ol>
          <button type="button" onClick={() => window.print()}>
            {de ? "Prüfbericht drucken" : "Print audit report"}
          </button>
        </section>
      )}
    </div>
  );
}
