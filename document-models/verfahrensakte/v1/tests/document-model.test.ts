/**
 * This is a scaffold file meant for customization:
 * - change it by adding new tests or modifying the existing ones
 */
/**
 * This is a scaffold file meant for customization:
 * - change it by adding new tests or modifying the existing ones
 */

import {
  assertIsVerfahrensakteDocument,
  assertIsVerfahrensakteState,
  initialGlobalState,
  initialLocalState,
  isVerfahrensakteDocument,
  isVerfahrensakteState,
  utils,
  verfahrensakteDocumentType,
} from "document-models/verfahrensakte/v1";
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";

describe("Verfahrensakte Document Model", () => {
  it("should create a new Verfahrensakte document", () => {
    const document = utils.createDocument();

    expect(document).toBeDefined();
    expect(document.header.documentType).toBe(verfahrensakteDocumentType);
  });

  it("should create a new Verfahrensakte document with a valid initial state", () => {
    const document = utils.createDocument();
    expect(document.state.global).toStrictEqual(initialGlobalState);
    expect(document.state.local).toStrictEqual(initialLocalState);
    expect(isVerfahrensakteDocument(document)).toBe(true);
    expect(isVerfahrensakteState(document.state)).toBe(true);
  });
  it("should reject a document that is not a Verfahrensakte document", () => {
    const wrongDocumentType = utils.createDocument();
    wrongDocumentType.header.documentType = "the-wrong-thing-1234";
    try {
      expect(assertIsVerfahrensakteDocument(wrongDocumentType)).toThrow();
      expect(isVerfahrensakteDocument(wrongDocumentType)).toBe(false);
    } catch (error) {
      expect(error).toBeInstanceOf(ZodError);
    }
  });
  const wrongState = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  wrongState.state.global = {
    ...{ notWhat: "you want" },
  };
  try {
    expect(isVerfahrensakteState(wrongState.state)).toBe(false);
    expect(assertIsVerfahrensakteState(wrongState.state)).toThrow();
    expect(isVerfahrensakteDocument(wrongState)).toBe(false);
    expect(assertIsVerfahrensakteDocument(wrongState)).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }

  const wrongInitialState = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  wrongInitialState.initialState.global = {
    ...{ notWhat: "you want" },
  };
  try {
    expect(isVerfahrensakteState(wrongInitialState.state)).toBe(false);
    expect(assertIsVerfahrensakteState(wrongInitialState.state)).toThrow();
    expect(isVerfahrensakteDocument(wrongInitialState)).toBe(false);
    expect(assertIsVerfahrensakteDocument(wrongInitialState)).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }

  const missingIdInHeader = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  delete missingIdInHeader.header.id;
  try {
    expect(isVerfahrensakteDocument(missingIdInHeader)).toBe(false);
    expect(assertIsVerfahrensakteDocument(missingIdInHeader)).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }

  const missingNameInHeader = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  delete missingNameInHeader.header.name;
  try {
    expect(isVerfahrensakteDocument(missingNameInHeader)).toBe(false);
    expect(assertIsVerfahrensakteDocument(missingNameInHeader)).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }

  const missingCreatedAtUtcIsoInHeader = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  delete missingCreatedAtUtcIsoInHeader.header.createdAtUtcIso;
  try {
    expect(isVerfahrensakteDocument(missingCreatedAtUtcIsoInHeader)).toBe(
      false,
    );
    expect(
      assertIsVerfahrensakteDocument(missingCreatedAtUtcIsoInHeader),
    ).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }

  const missingLastModifiedAtUtcIsoInHeader = utils.createDocument();
  // @ts-expect-error - we are testing the error case
  delete missingLastModifiedAtUtcIsoInHeader.header.lastModifiedAtUtcIso;
  try {
    expect(isVerfahrensakteDocument(missingLastModifiedAtUtcIsoInHeader)).toBe(
      false,
    );
    expect(
      assertIsVerfahrensakteDocument(missingLastModifiedAtUtcIsoInHeader),
    ).toThrow();
  } catch (error) {
    expect(error).toBeInstanceOf(ZodError);
  }
});
