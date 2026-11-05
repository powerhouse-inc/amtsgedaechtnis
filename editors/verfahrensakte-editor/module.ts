/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import type { EditorModule } from "document-model";
import type {
  VerfahrensakteAction,
  VerfahrensakteDocument,
} from "document-models/verfahrensakte";
import { lazy } from "react";

/** Document editor module for the "amtsgedaechtnis/verfahrensakte" document type */
export const VerfahrensakteEditor: EditorModule<
  VerfahrensakteDocument,
  VerfahrensakteAction
> = {
  Component: lazy(() => import("./editor.js")),
  documentTypes: ["amtsgedaechtnis/verfahrensakte"],
  config: {
    id: "verfahrensakte-editor",
    name: "Verfahrensakte Editor",
  },
};
