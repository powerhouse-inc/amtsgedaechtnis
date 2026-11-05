/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 * Factory methods for creating VerfahrensakteDocument instances
 */
import type { PHAuthState, PHBaseState, PHDocumentState } from "document-model";
import { createBaseState, defaultBaseState } from "document-model";
import type {
  VerfahrensakteDocument,
  VerfahrensakteGlobalState,
  VerfahrensakteLocalState,
  VerfahrensaktePHState,
} from "./types.js";
import { utils } from "./utils.js";

export function defaultGlobalState(): VerfahrensakteGlobalState {
  return {
    aktenzeichen: null,
    vorhaben: null,
    status: "ANGELEGT",
    engine: null,
    eroeffnetAm: null,
    abgeschlossenAm: null,
    ergebnis: null,
    variablen: [],
    regelauswertungen: [],
    aufgaben: [],
    entscheidungen: [],
    ereignisse: [],
    engineLoeschung: null,
  };
}

export function defaultLocalState(): VerfahrensakteLocalState {
  return {};
}

export function defaultPHState(): VerfahrensaktePHState {
  return {
    ...defaultBaseState(),
    global: defaultGlobalState(),
    local: defaultLocalState(),
  };
}

export function createGlobalState(
  state?: Partial<VerfahrensakteGlobalState>,
): VerfahrensakteGlobalState {
  return {
    ...defaultGlobalState(),
    ...(state || {}),
  };
}

export function createLocalState(
  state?: Partial<VerfahrensakteLocalState>,
): VerfahrensakteLocalState {
  return {
    ...defaultLocalState(),
    ...(state || {}),
  } as VerfahrensakteLocalState;
}

export function createState(
  baseState?: Partial<PHBaseState>,
  globalState?: Partial<VerfahrensakteGlobalState>,
  localState?: Partial<VerfahrensakteLocalState>,
): VerfahrensaktePHState {
  return {
    ...createBaseState(baseState?.auth, baseState?.document),
    global: createGlobalState(globalState),
    local: createLocalState(localState),
  };
}

/**
 * Creates a VerfahrensakteDocument with custom global and local state
 * This properly handles the PHBaseState requirements while allowing
 * document-specific state to be set.
 */
export function createVerfahrensakteDocument(
  state?: Partial<{
    auth?: Partial<PHAuthState>;
    document?: Partial<PHDocumentState>;
    global?: Partial<VerfahrensakteGlobalState>;
    local?: Partial<VerfahrensakteLocalState>;
  }>,
): VerfahrensakteDocument {
  const document = utils.createDocument(
    createState(
      createBaseState(state?.auth, { version: 1, ...state?.document }),
      state?.global,
      state?.local,
    ),
  );

  return document;
}
