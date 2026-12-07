# Regieplan: Amtsgedächtnis (DEMO, ~55 s)

**These:** Die Engine darf vergessen — per Policy, per TTL, per DSGVO-Löschung. Die Verfahrensakte
überlebt trotzdem, weil sie nie in der Engine gelebt hat.

**Die Frage, die heute niemand beantworten kann:** „Zwei Jahre später fragt der Rechnungshof: Wer hat
Bauantrag #4471 freigegeben, wann, nach welcher Regel, und was war der Stand davor? Zeigen Sie es mir.“

**Was wir nicht sagen:** dass Camunda schlecht orchestriert oder IDP/ABBYY versagt. Die lösen
Orchestrierung und Extraktion. Hier geht es um den Entscheidungsnachweis.

## Echt vs. simuliert

| Echt | Simuliert (DEMO) |
| --- | --- |
| Camunda 8.10.8 Self-Managed (Zeebe, Operate, Tasklist; H2) in Docker | Bauaufsicht, Aktenzeichen, Vorhaben |
| BPMN mit drei Camunda-User-Tasks, DMN-Tabelle (Verfahrensart nach § 63/§ 64 BauO Bln) | die drei Personen (Sabine Kühn, Dr. Tarek Okafor, Miriam Hoffmann) |
| Zeebe-Exporter (Java, Exporter-SPI, Apache-2.0) im Broker | Antragsteller (pseudonymisiert) |
| `POST /v2/process-instances/{key}/deletion` — echte, unwiderrufliche Löschung | — |
| Powerhouse-Reactor: eine Verfahrensakte pro Instanz, jede Zeile eine typisierte Operation | — |
| Hash-Kette, im Reducer versiegelt und im Browser mit WebCrypto nachgerechnet | — |

Die Bühne hat kleine Schaltflächen, damit eine Person drei Beamte spielen kann. Sie ruft dabei die
normale Camunda-REST-API auf (Zuweisen, Abschließen) — dieselben Aufgaben sind in Tasklist sichtbar.

## Vorbereitung (einmal, ~1 min)

```sh
pnpm install
pnpm demo:up        # Exporter-Jar, Switchboard (falls nicht läuft), Camunda, Deployment
pnpm demo:e2e       # Generalprobe headless: alle drei Akte, ~12 s
```

- Browser im Vollbild, 1920×1080: **Bühne** `http://localhost:2633/buehne`
- Zweiter Tab: **Operate** `http://127.0.0.1:8080/operate`, als `demo`/`demo` angemeldet
- Weiterschalten: **→** oder **Leertaste** (oder die Schaltflächen oben). Mehrfaches Drücken
  schadet nicht: ein Schritt startet erst, wenn Camunda den vorigen bestätigt hat.

## Ablauf

**0 · Startbild (5 s).** „Wer hat den Bauantrag freigegeben?“ — die Frage steht im Raum.

**1 · DISPATCH (≈ 20 s).** → *Bauantrag stellen*. Links erscheint die Camunda-Instanz, rechts entsteht
die Akte: Bl. 1 Eingang, Bl. 2 Regelauswertung (DMN-Treffer `regel_gk_1_3`, Zeile 2 → vereinfachtes
Verfahren, § 63 BauO Bln).
→ → → drei Freigaben. Pro Freigabe landet ein Stempel auf einem neuen Blatt: wer, wann, nach welcher
Regel, mit Begründung; „Stand vor der Entscheidung“ aufklappbar; Siegel und Vorgänger-Siegel.
Unten läuft der Exporter-Strom mit: jede Zeile ein Zeebe-Record mit Log-Position.

> Sprechtext: „Das ist kein Mock. Echtes Camunda 8.10. Der Exporter sitzt im Broker und schickt
> jeden Record als typisierte Operation in eine Verfahrensakte. Die Engine weiß davon nichts.“

**2 · DESTROY (≈ 15 s).** → *Instanz in Camunda löschen*. Links: `POST /v2/process-instances/{key}/deletion`
und Camundas eigener Satz „Deletion is irreversible.“ Rechts erscheint sofort der rote **Vermerk**:
Der Exporter hat den `HISTORY_DELETION`-Record der Engine selbst gemeldet — noch bevor Operate die
Instanz verschwinden lässt (Operate räumt asynchron auf, ~8 s). Dann: **404**.
Optional in den Operate-Tab wechseln: Instanz nicht mehr auffindbar.

**3 · REPLAY / Money Shot (≈ 15 s).** → *Prüfanfrage beantworten*. Links: nichts mehr. Rechts: die
vollständige Kette mit drei Beteiligten, beantwortet allein aus der Akte („Camunda wurde nicht
gefragt“). Oben rechts: „✓ Hash-Kette intakt · 3 Siegel“.

> Sprechtext: „Die Engine darf vergessen — per Policy, per TTL, per DSGVO. Die Akte nicht.“

**Auf Kamera sagen (Pflicht):** „Der Exporter sieht nur Records, die *nach* seiner Konfiguration
entstehen. Es gibt keinen Backfill. Wer ihn heute einschaltet, hat gestern schon verloren.“

## Ehrliche Antworten auf erwartbare Fragen

- **Wer ist „Akteur“?** In der Demo der Camunda-`assignee` der User-Task. Die Demo betreibt die
  Camunda-API ohne Anmeldung (`unprotectedApi`); jeder Record trägt deshalb
  `authorized_anonymous_user`. In Produktion: Camunda-Identity/OIDC (der Record trägt dann die
  Identität) und zusätzlich signierte Powerhouse-Operationen.
- **DSGVO vs. Akte?** Löschen in der Engine ist legitim (Datenminimierung, Aufräumen). Die Akte folgt
  der Aktenführungspflicht und den Aufbewahrungsfristen der Behörde; der Antragsteller ist in der Demo
  pseudonymisiert. Eine Löschung in der Akte wäre eine eigene, dokumentierte Operation (nicht Teil
  der Demo).
- **Camunda SaaS?** Dort gibt es keine Exporter. Variante: ein Job-Worker oder die Query-API schreibt
  in Powerhouse. Lead-Liste danach segmentieren. Nicht gebaut.
- **Was, wenn Powerhouse ausfällt?** Der Exporter bestätigt eine Log-Position erst, wenn Powerhouse
  den Batch angenommen hat. Fällt Powerhouse aus, puffert er (bis 5000 Records), danach bremst er den
  Export — Daten gehen nicht verloren, aber Zeebe kann seinen Log nicht kompaktieren. Das ist die
  dokumentierte Pflicht jedes Exporters (`updateLastExportedRecordPosition`).
- **Doppelte Records?** Nach einem Broker-Neustart sendet Zeebe ab der letzten bestätigten Position
  erneut. Jede Operation trägt Partition + Log-Position; eine bekannte Position ist ein No-op.
- **Camunda neu aufgesetzt, gleiche Instanzschlüssel?** Ein neuer Prozessstart unter einem bekannten
  Schlüssel (anderer Zeitpunkt) legt eine neue Akte an.
- **Partner-Angle:** Der Exporter ist ein Baustein, den ein Integrator (Holisticon, WDW eLab, Ritense)
  einmal baut und in jedes regulierte Camunda-Projekt mitverkauft. Er ersetzt nichts, was sie verkaufen.

## Quellen

- Camunda Docs, Process instance deletion — „Deletion is irreversible.“
  <https://docs.camunda.io/docs/components/concepts/process-instance-deletion/>
- Camunda REST API, Delete process instance (seit 8.9)
  <https://docs.camunda.io/docs/apis-tools/orchestration-cluster-api-rest/specifications/delete-process-instance/>
- Camunda Docs, Exporters — „If no exporters are configured, Zeebe automatically deletes data when
  it's no longer needed.“
- Camunda 8 SaaS: Orchestration-Cluster-Historie standardmäßig 30 Tage.

## Videos

Aufgezeichnet am 2026-11-05 gegen den echten Stack (Bühne + echtes Operate vor/nach der Löschung,
Untertitel im Bild, ~65 s): `~/Downloads/2026-11-05-amtsgedaechtnis-camunda-demo-de.mp4` und `…-en.mp4`.
Die Aufnahme lief mit Playwright (Chromium headless, 1920×1080); Operate-Login vorab im selben Tab,
dann weggeschnitten.

Gedächtnis (Knowledge Vault), ebenfalls gegen den echten Stack, ~80 s:
`~/Downloads/2026-11-05-amtsgedaechtnis-wissen-demo-de.mp4` und `…-en.mp4`. Bühne (neuer Fall, drei
Entscheidungen, Löschung) → Knowledge Vault: die drei Notizen des Falls zur Prüfung, Notiz mit Regel,
DMN-Treffer und Siegel, Freigabe durch eine Person (der Exporter darf nicht selbst freigeben) →
CANONICAL, Hash-Ketten im Wissensgraph, Suche nach Präzedenzfällen. Bühne in 1920×1080, Vault in
1440×810 aufgenommen und auf 1080p skaliert (lesbar).

## Aufräumen

`pnpm demo:reset` — Camunda vergisst alles (`docker compose down -v`). Die Akten in Powerhouse
bleiben. Genau das ist die Pointe.
