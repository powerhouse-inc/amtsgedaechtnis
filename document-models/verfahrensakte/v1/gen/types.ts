/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import type { PHBaseState, PHDocument } from "document-model";
import type { VerfahrensakteAction } from "./actions.js";
import type { VerfahrensakteState as VerfahrensakteGlobalState } from "./schema/types.js";

type VerfahrensakteLocalState = Record<PropertyKey, never>;

type VerfahrensaktePHState = PHBaseState & {
  global: VerfahrensakteGlobalState;
  local: VerfahrensakteLocalState;
};
type VerfahrensakteDocument = PHDocument<VerfahrensaktePHState>;

export * from "./schema/types.js";

export type {
  VerfahrensakteAction,
  VerfahrensakteDocument,
  VerfahrensakteGlobalState,
  VerfahrensakteLocalState,
  VerfahrensaktePHState,
};
