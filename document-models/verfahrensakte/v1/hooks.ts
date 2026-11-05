/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import type { DocumentDispatch } from "@powerhousedao/reactor-browser";
import {
  useDocumentById,
  useDocumentsInSelectedDrive,
  useDocumentsInSelectedFolder,
  useSelectedDocument,
} from "@powerhousedao/reactor-browser";
import type {
  VerfahrensakteAction,
  VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import {
  assertIsVerfahrensakteDocument,
  isVerfahrensakteDocument,
} from "./gen/document-schema.js";

/** Hook to get a Verfahrensakte document by its id */
export function useVerfahrensakteDocumentById(
  documentId: string | null | undefined,
):
  | [VerfahrensakteDocument, DocumentDispatch<VerfahrensakteAction>]
  | [undefined, undefined] {
  const [document, dispatch] = useDocumentById(documentId);
  if (!isVerfahrensakteDocument(document)) return [undefined, undefined];
  return [document, dispatch];
}

/** Hook to get the selected Verfahrensakte document */
export function useSelectedVerfahrensakteDocument(): [
  VerfahrensakteDocument,
  DocumentDispatch<VerfahrensakteAction>,
] {
  const [document, dispatch] = useSelectedDocument();

  assertIsVerfahrensakteDocument(document);
  return [document, dispatch] as const;
}

/** Hook to get all Verfahrensakte documents in the selected drive */
export function useVerfahrensakteDocumentsInSelectedDrive() {
  const documentsInSelectedDrive = useDocumentsInSelectedDrive();
  return documentsInSelectedDrive?.filter(isVerfahrensakteDocument);
}

/** Hook to get all Verfahrensakte documents in the selected folder */
export function useVerfahrensakteDocumentsInSelectedFolder() {
  const documentsInSelectedFolder = useDocumentsInSelectedFolder();
  return documentsInSelectedFolder?.filter(isVerfahrensakteDocument);
}
