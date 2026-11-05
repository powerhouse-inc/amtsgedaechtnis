import type { VerfahrensakteEngineExportOperations } from "document-models/verfahrensakte/v1";
import {
  MissingActorError,
  TaskNotFoundError,
} from "../../gen/engine-export/error.js";
import { entscheidungHash } from "../../../../../lib/akte-hash.js";

export const verfahrensakteEngineExportOperations: VerfahrensakteEngineExportOperations =
  {
    openCaseOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      if (state.engine) return;
      state.engine = {
        processInstanceKey: action.input.processInstanceKey,
        processDefinitionKey: action.input.processDefinitionKey ?? null,
        bpmnProcessId: action.input.bpmnProcessId,
        version: action.input.version ?? null,
        partitionId: action.input.partitionId,
        tenantId: action.input.tenantId ?? null,
      };
      state.status = "LAUFEND";
      state.eroeffnetAm = action.input.zeitpunkt;
    },
    recordVariableOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      const existing = state.variablen.find(
        (v) => v.name === action.input.name,
      );
      if (existing) {
        existing.wert = action.input.wert;
        existing.geaendertAm = action.input.zeitpunkt;
        existing.logPosition = action.input.logPosition;
      } else {
        state.variablen.push({
          id: eventId,
          name: action.input.name,
          wert: action.input.wert,
          geaendertAm: action.input.zeitpunkt,
          logPosition: action.input.logPosition,
        });
      }
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(action.input.wert);
      } catch {
        parsed = null;
      }
      if (action.input.name === "aktenzeichen" && typeof parsed === "string")
        state.aktenzeichen = parsed;
      if (action.input.name === "vorhaben" && typeof parsed === "string")
        state.vorhaben = parsed;
    },
    recordRuleEvaluationOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      state.regelauswertungen.push({
        id: action.input.id,
        decisionId: action.input.decisionId,
        decisionName: action.input.decisionName ?? null,
        decisionVersion: action.input.decisionVersion ?? null,
        ergebnis: action.input.ergebnis,
        treffer: action.input.treffer.map((t) => ({
          regelId: t.regelId,
          regelIndex: t.regelIndex,
        })),
        eingaben: action.input.eingaben.map((e) => ({
          name: e.name,
          wert: e.wert,
        })),
        ausgewertetAm: action.input.zeitpunkt,
        logPosition: action.input.logPosition,
      });
    },
    recordTaskCreatedOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      if (
        state.aufgaben.some((a) => a.userTaskKey === action.input.userTaskKey)
      )
        return;
      const snapshot: Record<string, unknown> = {};
      for (const v of state.variablen) {
        try {
          snapshot[v.name] = JSON.parse(v.wert);
        } catch {
          snapshot[v.name] = v.wert;
        }
      }
      state.aufgaben.push({
        id: eventId,
        userTaskKey: action.input.userTaskKey,
        elementId: action.input.elementId,
        name: action.input.name,
        kandidatengruppen: [...action.input.kandidatengruppen],
        regel: action.input.regel ?? null,
        status: "OFFEN",
        zugewiesenAn: null,
        erstelltAm: action.input.zeitpunkt,
        zustandBeiVorlage: JSON.stringify(snapshot),
      });
    },
    recordTaskAssignedOperation(state, action) {
      const aufgabe = state.aufgaben.find(
        (a) => a.userTaskKey === action.input.userTaskKey,
      );
      if (!aufgabe)
        throw new TaskNotFoundError(
          `Aufgabe ${action.input.userTaskKey} ist nicht in der Akte`,
        );
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      aufgabe.zugewiesenAn = action.input.zugewiesenAn;
      if (aufgabe.status === "OFFEN") aufgabe.status = "ZUGEWIESEN";
    },
    recordDecisionOperation(state, action) {
      const aufgabe = state.aufgaben.find(
        (a) => a.userTaskKey === action.input.userTaskKey,
      );
      if (!aufgabe)
        throw new TaskNotFoundError(
          `Aufgabe ${action.input.userTaskKey} ist nicht in der Akte`,
        );
      if (!action.input.akteur.trim())
        throw new MissingActorError(
          "Eine Entscheidung braucht eine handelnde Person",
        );
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      if (
        state.entscheidungen.some(
          (e) => e.userTaskKey === action.input.userTaskKey,
        )
      )
        return;
      const vorgaenger = state.entscheidungen.at(-1);
      const eintrag = {
        id: action.input.id,
        schritt: state.entscheidungen.length + 1,
        userTaskKey: action.input.userTaskKey,
        elementId: aufgabe.elementId,
        aufgabe: aufgabe.name,
        akteur: action.input.akteur,
        rolle: aufgabe.kandidatengruppen[0] ?? null,
        entscheidung: action.input.entscheidung,
        begruendung: action.input.begruendung ?? null,
        regel: aufgabe.regel ?? null,
        regelauswertungId: state.regelauswertungen.at(-1)?.id ?? null,
        vorherigerZustand: aufgabe.zustandBeiVorlage,
        vierAugenErfuellt: !state.entscheidungen.some(
          (e) => e.akteur === action.input.akteur,
        ),
        entschiedenAm: action.input.zeitpunkt,
        logPosition: action.input.logPosition,
        vorgaengerHash: vorgaenger?.hash ?? null,
      };
      state.entscheidungen.push({
        ...eintrag,
        hash: entscheidungHash(eintrag),
      });
      aufgabe.status = "ERLEDIGT";
      aufgabe.zugewiesenAn = action.input.akteur;
    },
    closeCaseOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
      state.status = action.input.status;
      state.abgeschlossenAm = action.input.zeitpunkt;
      state.ergebnis = action.input.ergebnis ?? null;
    },
    recordEngineEventOperation(state, action) {
      const eventId = `${action.input.partitionId}-${action.input.logPosition}`;
      if (state.ereignisse.some((e) => e.id === eventId)) return;
      state.ereignisse.push({
        id: eventId,
        partitionId: action.input.partitionId,
        logPosition: action.input.logPosition,
        valueType: action.input.valueType,
        intent: action.input.intent,
        zeitpunkt: action.input.zeitpunkt,
        zusammenfassung: action.input.zusammenfassung,
      });
    },
    recordEngineDeletionOperation(state, action) {
      if (state.engineLoeschung) return;
      state.engineLoeschung = {
        festgestelltAm: action.input.festgestelltAm,
        quelle: action.input.quelle,
        hinweis: action.input.hinweis ?? null,
      };
    },
  };
