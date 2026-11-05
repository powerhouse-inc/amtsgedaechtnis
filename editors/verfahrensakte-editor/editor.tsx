import { DocumentToolbar } from "@powerhousedao/design-system/connect";
import type { EditorProps } from "document-model";
import type {
  VerfahrensakteAction,
  VerfahrensakteDocument,
} from "document-models/verfahrensakte";
import { AkteStyles } from "./components/AkteStyles.js";
import { AkteView } from "./components/AkteView.js";
import { pruefantwort } from "./lib/akte-view.js";

/**
 * The Verfahrensakte, read-only: every operation comes from the Zeebe
 * exporter. Officials decide in Camunda; the Akte keeps the record.
 */
export default function Editor({
  document,
}: EditorProps<VerfahrensakteDocument, VerfahrensakteAction>) {
  const state = document.state.global;
  return (
    <div className="mx-auto max-w-4xl bg-background p-6">
      <DocumentToolbar document={document} />
      <AkteStyles />
      <div style={{ marginTop: 16 }}>
        <AkteView state={state} />
      </div>
      {state.entscheidungen.length > 0 && (
        <section
          className="ag-akte"
          style={{ marginTop: 16, background: "#fff" }}
          aria-label="Prüfbericht"
        >
          <h3 style={{ marginTop: 0 }}>
            Prüfbericht: Wer hat {state.aktenzeichen ?? "diesen Vorgang"}{" "}
            entschieden?
          </h3>
          <ol>
            {pruefantwort(state).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ol>
          <button type="button" onClick={() => window.print()}>
            Prüfbericht drucken
          </button>
        </section>
      )}
    </div>
  );
}
