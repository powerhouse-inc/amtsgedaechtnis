/* eslint-disable @typescript-eslint/no-empty-object-type */
/* eslint-disable @typescript-eslint/no-unused-vars */
import * as z from "zod";
import type {
  Aufgabe,
  AufgabenStatus,
  CloseCaseInput,
  EngineLoeschung,
  EngineReferenz,
  Entscheidung,
  Ereignis,
  OpenCaseInput,
  RecordDecisionInput,
  RecordEngineDeletionInput,
  RecordEngineEventInput,
  RecordRuleEvaluationEingabeInput,
  RecordRuleEvaluationInput,
  RecordRuleEvaluationTrefferInput,
  RecordTaskAssignedInput,
  RecordTaskCreatedInput,
  RecordVariableInput,
  RegelEingabe,
  RegelTreffer,
  Regelauswertung,
  Variable,
  VerfahrensStatus,
  VerfahrensakteState,
} from "./types.js";

type Properties<T> = Required<{
  [K in keyof T]: z.ZodType<T[K]>;
}>;

type definedNonNullAny = {};

export const isDefinedNonNullAny = (v: any): v is definedNonNullAny =>
  v !== undefined && v !== null;

export const definedNonNullAnySchema = z
  .any()
  .refine((v) => isDefinedNonNullAny(v));

export const AufgabenStatusSchema = z.enum(["ERLEDIGT", "OFFEN", "ZUGEWIESEN"]);

export const VerfahrensStatusSchema = z.enum([
  "ABGEBROCHEN",
  "ABGELEHNT",
  "ABGESCHLOSSEN",
  "ANGELEGT",
  "LAUFEND",
]);

export function AufgabeSchema(): z.ZodObject<Properties<Aufgabe>> {
  return z.object({
    __typename: z.literal("Aufgabe").optional(),
    elementId: z.string(),
    erstelltAm: z.iso.datetime(),
    id: z.string(),
    kandidatengruppen: z.array(z.string()),
    name: z.string(),
    regel: z.string().nullish(),
    status: AufgabenStatusSchema,
    userTaskKey: z.string(),
    zugewiesenAn: z.string().nullish(),
    zustandBeiVorlage: z.string(),
  });
}

export function CloseCaseInputSchema(): z.ZodObject<
  Properties<CloseCaseInput>
> {
  return z.object({
    ergebnis: z.string().nullish(),
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    status: VerfahrensStatusSchema,
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function EngineLoeschungSchema(): z.ZodObject<
  Properties<EngineLoeschung>
> {
  return z.object({
    __typename: z.literal("EngineLoeschung").optional(),
    festgestelltAm: z.iso.datetime(),
    hinweis: z.string().nullish(),
    quelle: z.string(),
  });
}

export function EngineReferenzSchema(): z.ZodObject<
  Properties<EngineReferenz>
> {
  return z.object({
    __typename: z.literal("EngineReferenz").optional(),
    bpmnProcessId: z.string(),
    partitionId: z.number(),
    processDefinitionKey: z.string().nullish(),
    processInstanceKey: z.string(),
    tenantId: z.string().nullish(),
    version: z.number().nullish(),
  });
}

export function EntscheidungSchema(): z.ZodObject<Properties<Entscheidung>> {
  return z.object({
    __typename: z.literal("Entscheidung").optional(),
    akteur: z.string(),
    aufgabe: z.string(),
    begruendung: z.string().nullish(),
    elementId: z.string(),
    entscheidung: z.string(),
    entschiedenAm: z.iso.datetime(),
    hash: z.string(),
    id: z.string(),
    logPosition: z.string(),
    regel: z.string().nullish(),
    regelauswertungId: z.string().nullish(),
    rolle: z.string().nullish(),
    schritt: z.number(),
    userTaskKey: z.string(),
    vierAugenErfuellt: z.boolean(),
    vorgaengerHash: z.string().nullish(),
    vorherigerZustand: z.string(),
  });
}

export function EreignisSchema(): z.ZodObject<Properties<Ereignis>> {
  return z.object({
    __typename: z.literal("Ereignis").optional(),
    id: z.string(),
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function OpenCaseInputSchema(): z.ZodObject<Properties<OpenCaseInput>> {
  return z.object({
    bpmnProcessId: z.string(),
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    processDefinitionKey: z.string().nullish(),
    processInstanceKey: z.string(),
    tenantId: z.string().nullish(),
    valueType: z.string(),
    version: z.number().nullish(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RecordDecisionInputSchema(): z.ZodObject<
  Properties<RecordDecisionInput>
> {
  return z.object({
    akteur: z.string(),
    begruendung: z.string().nullish(),
    entscheidung: z.string(),
    id: z.string(),
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    userTaskKey: z.string(),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RecordEngineDeletionInputSchema(): z.ZodObject<
  Properties<RecordEngineDeletionInput>
> {
  return z.object({
    festgestelltAm: z.iso.datetime(),
    hinweis: z.string().nullish(),
    quelle: z.string(),
  });
}

export function RecordEngineEventInputSchema(): z.ZodObject<
  Properties<RecordEngineEventInput>
> {
  return z.object({
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RecordRuleEvaluationEingabeInputSchema(): z.ZodObject<
  Properties<RecordRuleEvaluationEingabeInput>
> {
  return z.object({
    name: z.string(),
    wert: z.string(),
  });
}

export function RecordRuleEvaluationInputSchema(): z.ZodObject<
  Properties<RecordRuleEvaluationInput>
> {
  return z.object({
    decisionId: z.string(),
    decisionName: z.string().nullish(),
    decisionVersion: z.number().nullish(),
    eingaben: z.array(z.lazy(() => RecordRuleEvaluationEingabeInputSchema())),
    ergebnis: z.string(),
    id: z.string(),
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    treffer: z.array(z.lazy(() => RecordRuleEvaluationTrefferInputSchema())),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RecordRuleEvaluationTrefferInputSchema(): z.ZodObject<
  Properties<RecordRuleEvaluationTrefferInput>
> {
  return z.object({
    regelId: z.string(),
    regelIndex: z.number(),
  });
}

export function RecordTaskAssignedInputSchema(): z.ZodObject<
  Properties<RecordTaskAssignedInput>
> {
  return z.object({
    intent: z.string(),
    logPosition: z.string(),
    partitionId: z.number(),
    userTaskKey: z.string(),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zugewiesenAn: z.string(),
    zusammenfassung: z.string(),
  });
}

export function RecordTaskCreatedInputSchema(): z.ZodObject<
  Properties<RecordTaskCreatedInput>
> {
  return z.object({
    elementId: z.string(),
    intent: z.string(),
    kandidatengruppen: z.array(z.string()),
    logPosition: z.string(),
    name: z.string(),
    partitionId: z.number(),
    regel: z.string().nullish(),
    userTaskKey: z.string(),
    valueType: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RecordVariableInputSchema(): z.ZodObject<
  Properties<RecordVariableInput>
> {
  return z.object({
    intent: z.string(),
    logPosition: z.string(),
    name: z.string(),
    partitionId: z.number(),
    valueType: z.string(),
    wert: z.string(),
    zeitpunkt: z.iso.datetime(),
    zusammenfassung: z.string(),
  });
}

export function RegelEingabeSchema(): z.ZodObject<Properties<RegelEingabe>> {
  return z.object({
    __typename: z.literal("RegelEingabe").optional(),
    name: z.string(),
    wert: z.string(),
  });
}

export function RegelTrefferSchema(): z.ZodObject<Properties<RegelTreffer>> {
  return z.object({
    __typename: z.literal("RegelTreffer").optional(),
    regelId: z.string(),
    regelIndex: z.number(),
  });
}

export function RegelauswertungSchema(): z.ZodObject<
  Properties<Regelauswertung>
> {
  return z.object({
    __typename: z.literal("Regelauswertung").optional(),
    ausgewertetAm: z.iso.datetime(),
    decisionId: z.string(),
    decisionName: z.string().nullish(),
    decisionVersion: z.number().nullish(),
    eingaben: z.array(z.lazy(() => RegelEingabeSchema())),
    ergebnis: z.string(),
    id: z.string(),
    logPosition: z.string(),
    treffer: z.array(z.lazy(() => RegelTrefferSchema())),
  });
}

export function VariableSchema(): z.ZodObject<Properties<Variable>> {
  return z.object({
    __typename: z.literal("Variable").optional(),
    geaendertAm: z.iso.datetime(),
    id: z.string(),
    logPosition: z.string(),
    name: z.string(),
    wert: z.string(),
  });
}

export function VerfahrensakteStateSchema(): z.ZodObject<
  Properties<VerfahrensakteState>
> {
  return z.object({
    __typename: z.literal("VerfahrensakteState").optional(),
    abgeschlossenAm: z.iso.datetime().nullish(),
    aktenzeichen: z.string().nullish(),
    aufgaben: z.array(z.lazy(() => AufgabeSchema())),
    engine: z.lazy(() => EngineReferenzSchema().nullish()),
    engineLoeschung: z.lazy(() => EngineLoeschungSchema().nullish()),
    entscheidungen: z.array(z.lazy(() => EntscheidungSchema())),
    ereignisse: z.array(z.lazy(() => EreignisSchema())),
    ergebnis: z.string().nullish(),
    eroeffnetAm: z.iso.datetime().nullish(),
    regelauswertungen: z.array(z.lazy(() => RegelauswertungSchema())),
    status: VerfahrensStatusSchema,
    variablen: z.array(z.lazy(() => VariableSchema())),
    vorhaben: z.string().nullish(),
  });
}
