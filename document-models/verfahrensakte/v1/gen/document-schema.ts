/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import {
  BaseDocumentHeaderSchema,
  BaseDocumentStateSchema,
} from "document-model";
import { z } from "zod";
import { verfahrensakteDocumentType } from "./document-type.js";
import { VerfahrensakteStateSchema } from "./schema/zod.js";
import type { VerfahrensakteDocument, VerfahrensaktePHState } from "./types.js";

/** Schema for validating the header object of a Verfahrensakte document */
export const VerfahrensakteDocumentHeaderSchema =
  BaseDocumentHeaderSchema.extend({
    documentType: z.literal(verfahrensakteDocumentType),
  });

/** Schema for validating the state object of a Verfahrensakte document */
export const VerfahrensaktePHStateSchema = BaseDocumentStateSchema.extend({
  global: VerfahrensakteStateSchema(),
});

export const VerfahrensakteDocumentSchema = z.object({
  header: VerfahrensakteDocumentHeaderSchema,
  state: VerfahrensaktePHStateSchema,
  initialState: VerfahrensaktePHStateSchema,
});

/** Simple helper function to check if a state object is a Verfahrensakte document state object */
export function isVerfahrensakteState(
  state: unknown,
): state is VerfahrensaktePHState {
  return VerfahrensaktePHStateSchema.safeParse(state).success;
}

/** Simple helper function to assert that a document state object is a Verfahrensakte document state object */
export function assertIsVerfahrensakteState(
  state: unknown,
): asserts state is VerfahrensaktePHState {
  VerfahrensaktePHStateSchema.parse(state);
}

/** Simple helper function to check if a document is a Verfahrensakte document */
export function isVerfahrensakteDocument(
  document: unknown,
): document is VerfahrensakteDocument {
  return VerfahrensakteDocumentSchema.safeParse(document).success;
}

/** Simple helper function to assert that a document is a Verfahrensakte document */
export function assertIsVerfahrensakteDocument(
  document: unknown,
): asserts document is VerfahrensakteDocument {
  VerfahrensakteDocumentSchema.parse(document);
}
