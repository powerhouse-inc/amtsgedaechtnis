import type { DocumentNode } from "graphql";
import { gql } from "graphql-tag";

export const schema: DocumentNode = gql`
  type AmtsgedaechtnisApiSubgraphQueries {
    "Alle Verfahrensakten im Drive."
    akten: [AmtsgedaechtnisApiAkte!]!
    "Eine Akte nach Dokument-ID oder Camunda-Instanzschlüssel."
    akte(documentId: String, processInstanceKey: String): AmtsgedaechtnisApiAkte
    "Was Camunda (REST v2, Operate-Daten) über eine Instanz weiß."
    camunda(processInstanceKey: String!): AmtsgedaechtnisApiCamundaSicht!
  }

  type AmtsgedaechtnisApiAkte {
    documentId: String!
    name: String
    processInstanceKey: String
    aktenzeichen: String
    vorhaben: String
    status: String!
    engineGeloescht: Boolean!
    "Der globale Zustand der Akte als JSON."
    state: String!
    "Anzahl der Operationen im Dokument."
    operationen: Int!
  }

  type AmtsgedaechtnisApiCamundaSicht {
    erreichbar: Boolean!
    gefunden: Boolean!
    fehler: String
    operateUrl: String!
    instanz: AmtsgedaechtnisApiCamundaInstanz
    aufgaben: [AmtsgedaechtnisApiCamundaAufgabe!]!
    elemente: [AmtsgedaechtnisApiCamundaElement!]!
  }

  type AmtsgedaechtnisApiCamundaInstanz {
    processInstanceKey: String!
    processDefinitionId: String!
    state: String!
    startDate: String
    endDate: String
  }

  type AmtsgedaechtnisApiCamundaAufgabe {
    userTaskKey: String!
    elementId: String!
    name: String
    state: String!
    assignee: String
    candidateGroups: [String!]!
  }

  type AmtsgedaechtnisApiCamundaElement {
    elementId: String!
    elementName: String
    type: String!
    state: String!
    startDate: String
    endDate: String
  }

  type AmtsgedaechtnisApiIngestResult {
    accepted: Int!
    translated: Int!
    ignored: Int!
    rejected: Int!
    lastPosition: String
    documents: [String!]!
    "Neu im Gedächtnis (Knowledge Vault): Quellen und Entscheidungsnotizen."
    gedaechtnis: AmtsgedaechtnisApiGedaechtnisResult
  }

  type AmtsgedaechtnisApiGedaechtnisResult {
    quellen: Int!
    notizen: Int!
    fehler: [String!]!
  }

  type AmtsgedaechtnisApiOutcome {
    ok: Boolean!
    message: String!
    processInstanceKey: String
    dauerMs: Int
  }

  input AmtsgedaechtnisApiAntragInput {
    aktenzeichen: String!
    vorhaben: String!
    grundstueck: String!
    antragsteller: String!
    gebaeudeklasse: Int!
    sonderbau: Boolean!
  }

  type Query {
    amtsgedaechtnisApi: AmtsgedaechtnisApiSubgraphQueries!
  }

  type Mutation {
    "Empfängt Zeebe-Records (record.toJson()) vom PowerhouseExporter."
    ingestZeebeRecords(records: [String!]!): AmtsgedaechtnisApiIngestResult!
    "Startet ein Baugenehmigungsverfahren in Camunda."
    amtsgedaechtnisApiAntragStellen(
      antrag: AmtsgedaechtnisApiAntragInput!
    ): AmtsgedaechtnisApiOutcome!
    "Weist eine Benutzeraufgabe zu und schließt sie mit einer Entscheidung ab."
    amtsgedaechtnisApiEntscheiden(
      userTaskKey: String!
      akteur: String!
      entscheidung: String!
      begruendung: String
      ergebnis: String
    ): AmtsgedaechtnisApiOutcome!
    "Löscht eine abgeschlossene Instanz in Camunda (unwiderruflich)."
    amtsgedaechtnisApiLoeschen(
      processInstanceKey: String!
    ): AmtsgedaechtnisApiOutcome!
    "Zieht das Gedächtnis für alle Akten nach: je Entscheidung eine Wissensnotiz."
    amtsgedaechtnisApiGedaechtnisAbgleichen: AmtsgedaechtnisApiGedaechtnisResult!
  }
`;
