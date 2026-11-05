import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { DEFAULT_SWITCHBOARD, StageApi } from "./-buehne/api.js";
import { Stage } from "./-buehne/Stage.js";
import {
  isLang,
  type Lang,
} from "../../../editors/verfahrensakte-editor/lib/i18n.js";

type BuehneSearch = { pik?: string; sb?: string; lang?: Lang };

/**
 * The Bühne: the whole demo on one screen, without Connect's layout.
 * `?pik=<processInstanceKey>` opens a case, `?sb=<url>` picks the
 * switchboard (default http://localhost:7633), `?lang=en` English.
 */
export const Route = createFileRoute("/buehne")({
  staticData: { sidebar: "hidden" },
  validateSearch: (raw: Record<string, unknown>): BuehneSearch => ({
    pik: typeof raw.pik === "string" && raw.pik ? raw.pik : undefined,
    sb: typeof raw.sb === "string" && raw.sb ? raw.sb : undefined,
    lang: isLang(raw.lang) ? raw.lang : undefined,
  }),
  head: () => ({ meta: [{ title: "Amtsgedächtnis · Bühne" }] }),
  component: Buehne,
});

function Buehne() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const sb = search.sb ?? DEFAULT_SWITCHBOARD;
  const api = useMemo(() => new StageApi(sb), [sb]);
  return (
    <Stage
      api={api}
      pik={search.pik ?? null}
      setPik={(pik) =>
        void navigate({ search: (s) => ({ ...s, pik: pik ?? undefined }) })
      }
      lang={search.lang ?? "de"}
      setLang={(lang) =>
        void navigate({
          search: (s) => ({ ...s, lang: lang === "de" ? undefined : lang }),
        })
      }
    />
  );
}
