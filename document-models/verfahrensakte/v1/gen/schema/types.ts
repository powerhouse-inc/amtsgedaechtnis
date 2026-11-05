export type Maybe<T> = T | null | undefined;
export type InputMaybe<T> = T | null | undefined;
export type Exact<T extends { [key: string]: unknown }> = {
  [K in keyof T]: T[K];
};
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]?: Maybe<T[SubKey]>;
};
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]: Maybe<T[SubKey]>;
};
export type MakeEmpty<
  T extends { [key: string]: unknown },
  K extends keyof T,
> = { [_ in K]?: never };
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never;
    };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  Address: { input: `${string}:0x${string}`; output: `${string}:0x${string}` };
  Amount: {
    input: { unit?: string; value?: number };
    output: { unit?: string; value?: number };
  };
  Amount_Crypto: {
    input: { unit: string; value: string };
    output: { unit: string; value: string };
  };
  Amount_Currency: {
    input: { unit: string; value: string };
    output: { unit: string; value: string };
  };
  Amount_Fiat: {
    input: { unit: string; value: number };
    output: { unit: string; value: number };
  };
  Amount_Money: { input: number; output: number };
  Amount_Percentage: { input: number; output: number };
  Amount_Tokens: { input: number; output: number };
  AttachmentRef: {
    input: `attachment://v${number}:${string}`;
    output: `attachment://v${number}:${string}`;
  };
  Currency: { input: string; output: string };
  Date: { input: string; output: string };
  DateTime: { input: string; output: string };
  EmailAddress: { input: string; output: string };
  EthereumAddress: { input: string; output: string };
  OID: { input: string; output: string };
  OLabel: { input: string; output: string };
  PHID: { input: string; output: string };
  URL: { input: string; output: string };
  Unknown: { input: unknown; output: unknown };
  Upload: { input: File; output: File };
};

export type Aufgabe = {
  elementId: Scalars["String"]["output"];
  erstelltAm: Scalars["DateTime"]["output"];
  id: Scalars["OID"]["output"];
  kandidatengruppen: Array<Scalars["String"]["output"]>;
  name: Scalars["String"]["output"];
  regel: Maybe<Scalars["String"]["output"]>;
  status: AufgabenStatus;
  userTaskKey: Scalars["String"]["output"];
  zugewiesenAn: Maybe<Scalars["String"]["output"]>;
  zustandBeiVorlage: Scalars["String"]["output"];
};

export type AufgabenStatus = "ERLEDIGT" | "OFFEN" | "ZUGEWIESEN";

export type CloseCaseInput = {
  ergebnis?: InputMaybe<Scalars["String"]["input"]>;
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  status: VerfahrensStatus;
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type EngineLoeschung = {
  festgestelltAm: Scalars["DateTime"]["output"];
  hinweis: Maybe<Scalars["String"]["output"]>;
  quelle: Scalars["String"]["output"];
};

export type EngineReferenz = {
  bpmnProcessId: Scalars["String"]["output"];
  partitionId: Scalars["Int"]["output"];
  processDefinitionKey: Maybe<Scalars["String"]["output"]>;
  processInstanceKey: Scalars["String"]["output"];
  tenantId: Maybe<Scalars["String"]["output"]>;
  version: Maybe<Scalars["Int"]["output"]>;
};

export type Entscheidung = {
  akteur: Scalars["String"]["output"];
  aufgabe: Scalars["String"]["output"];
  begruendung: Maybe<Scalars["String"]["output"]>;
  elementId: Scalars["String"]["output"];
  entscheidung: Scalars["String"]["output"];
  entschiedenAm: Scalars["DateTime"]["output"];
  hash: Scalars["String"]["output"];
  id: Scalars["OID"]["output"];
  logPosition: Scalars["String"]["output"];
  regel: Maybe<Scalars["String"]["output"]>;
  regelauswertungId: Maybe<Scalars["OID"]["output"]>;
  rolle: Maybe<Scalars["String"]["output"]>;
  schritt: Scalars["Int"]["output"];
  userTaskKey: Scalars["String"]["output"];
  vierAugenErfuellt: Scalars["Boolean"]["output"];
  vorgaengerHash: Maybe<Scalars["String"]["output"]>;
  vorherigerZustand: Scalars["String"]["output"];
};

export type Ereignis = {
  id: Scalars["OID"]["output"];
  intent: Scalars["String"]["output"];
  logPosition: Scalars["String"]["output"];
  partitionId: Scalars["Int"]["output"];
  valueType: Scalars["String"]["output"];
  zeitpunkt: Scalars["DateTime"]["output"];
  zusammenfassung: Scalars["String"]["output"];
};

export type OpenCaseInput = {
  bpmnProcessId: Scalars["String"]["input"];
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  processDefinitionKey?: InputMaybe<Scalars["String"]["input"]>;
  processInstanceKey: Scalars["String"]["input"];
  tenantId?: InputMaybe<Scalars["String"]["input"]>;
  valueType: Scalars["String"]["input"];
  version?: InputMaybe<Scalars["Int"]["input"]>;
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordDecisionInput = {
  akteur: Scalars["String"]["input"];
  begruendung?: InputMaybe<Scalars["String"]["input"]>;
  entscheidung: Scalars["String"]["input"];
  id: Scalars["OID"]["input"];
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  userTaskKey: Scalars["String"]["input"];
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordEngineDeletionInput = {
  festgestelltAm: Scalars["DateTime"]["input"];
  hinweis?: InputMaybe<Scalars["String"]["input"]>;
  quelle: Scalars["String"]["input"];
};

export type RecordEngineEventInput = {
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordRuleEvaluationEingabeInput = {
  name: Scalars["String"]["input"];
  wert: Scalars["String"]["input"];
};

export type RecordRuleEvaluationInput = {
  decisionId: Scalars["String"]["input"];
  decisionName?: InputMaybe<Scalars["String"]["input"]>;
  decisionVersion?: InputMaybe<Scalars["Int"]["input"]>;
  eingaben: Array<RecordRuleEvaluationEingabeInput>;
  ergebnis: Scalars["String"]["input"];
  id: Scalars["OID"]["input"];
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  treffer: Array<RecordRuleEvaluationTrefferInput>;
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordRuleEvaluationTrefferInput = {
  regelId: Scalars["String"]["input"];
  regelIndex: Scalars["Int"]["input"];
};

export type RecordTaskAssignedInput = {
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  userTaskKey: Scalars["String"]["input"];
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zugewiesenAn: Scalars["String"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordTaskCreatedInput = {
  elementId: Scalars["String"]["input"];
  intent: Scalars["String"]["input"];
  kandidatengruppen: Array<Scalars["String"]["input"]>;
  logPosition: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  regel?: InputMaybe<Scalars["String"]["input"]>;
  userTaskKey: Scalars["String"]["input"];
  valueType: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RecordVariableInput = {
  intent: Scalars["String"]["input"];
  logPosition: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  partitionId: Scalars["Int"]["input"];
  valueType: Scalars["String"]["input"];
  wert: Scalars["String"]["input"];
  zeitpunkt: Scalars["DateTime"]["input"];
  zusammenfassung: Scalars["String"]["input"];
};

export type RegelEingabe = {
  name: Scalars["String"]["output"];
  wert: Scalars["String"]["output"];
};

export type RegelTreffer = {
  regelId: Scalars["String"]["output"];
  regelIndex: Scalars["Int"]["output"];
};

export type Regelauswertung = {
  ausgewertetAm: Scalars["DateTime"]["output"];
  decisionId: Scalars["String"]["output"];
  decisionName: Maybe<Scalars["String"]["output"]>;
  decisionVersion: Maybe<Scalars["Int"]["output"]>;
  eingaben: Array<RegelEingabe>;
  ergebnis: Scalars["String"]["output"];
  id: Scalars["OID"]["output"];
  logPosition: Scalars["String"]["output"];
  treffer: Array<RegelTreffer>;
};

export type Variable = {
  geaendertAm: Scalars["DateTime"]["output"];
  id: Scalars["OID"]["output"];
  logPosition: Scalars["String"]["output"];
  name: Scalars["String"]["output"];
  wert: Scalars["String"]["output"];
};

export type VerfahrensStatus =
  | "ABGEBROCHEN"
  | "ABGELEHNT"
  | "ABGESCHLOSSEN"
  | "ANGELEGT"
  | "LAUFEND";

export type VerfahrensakteState = {
  abgeschlossenAm: Maybe<Scalars["DateTime"]["output"]>;
  aktenzeichen: Maybe<Scalars["String"]["output"]>;
  aufgaben: Array<Aufgabe>;
  engine: Maybe<EngineReferenz>;
  engineLoeschung: Maybe<EngineLoeschung>;
  entscheidungen: Array<Entscheidung>;
  ereignisse: Array<Ereignis>;
  ergebnis: Maybe<Scalars["String"]["output"]>;
  eroeffnetAm: Maybe<Scalars["DateTime"]["output"]>;
  regelauswertungen: Array<Regelauswertung>;
  status: VerfahrensStatus;
  variablen: Array<Variable>;
  vorhaben: Maybe<Scalars["String"]["output"]>;
};
