/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import type { DocumentModelUtils, PHBaseState, Reducer } from "document-model";
import {
  baseCreateDocument,
  baseLoadFromInputVersioned,
  baseSaveToFileHandle,
  createBaseState,
} from "document-model";
import { verfahrensakteUpgradeManifest } from "../../upgrades/upgrade-manifest.js";
import {
  assertIsVerfahrensakteDocument,
  assertIsVerfahrensakteState,
  isVerfahrensakteDocument,
  isVerfahrensakteState,
} from "./document-schema.js";
import { verfahrensakteDocumentType } from "./document-type.js";
import { reducer } from "./reducer.js";
import type {
  VerfahrensakteGlobalState,
  VerfahrensakteLocalState,
  VerfahrensaktePHState,
} from "./types.js";

export const initialGlobalState: VerfahrensakteGlobalState = {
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
export const initialLocalState: VerfahrensakteLocalState = {};

export const utils: DocumentModelUtils<VerfahrensaktePHState> = {
  fileExtension: ".akte",
  createState(state) {
    return {
      ...createBaseState(state?.auth, { version: 1, ...state?.document }),
      global: { ...initialGlobalState, ...state?.global },
      local: { ...initialLocalState, ...state?.local },
    };
  },
  createDocument(state) {
    return baseCreateDocument(
      utils.createState,
      state,
      verfahrensakteDocumentType,
    );
  },
  saveToFileHandle(document, input) {
    return baseSaveToFileHandle(document, input);
  },
  loadFromInput(input) {
    return baseLoadFromInputVersioned(input, {
      reducers: { 1: reducer as unknown as Reducer<PHBaseState> },
      upgradeManifest: verfahrensakteUpgradeManifest,
    });
  },
  isStateOfType(state) {
    return isVerfahrensakteState(state);
  },
  assertIsStateOfType(state) {
    return assertIsVerfahrensakteState(state);
  },
  isDocumentOfType(document) {
    return isVerfahrensakteDocument(document);
  },
  assertIsDocumentOfType(document) {
    return assertIsVerfahrensakteDocument(document);
  },
};
