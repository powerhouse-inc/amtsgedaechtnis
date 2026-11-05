/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import { type SignalDispatch } from "document-model";
import type { VerfahrensakteGlobalState } from "../types.js";
import type {
  CloseCaseAction,
  OpenCaseAction,
  RecordDecisionAction,
  RecordEngineDeletionAction,
  RecordEngineEventAction,
  RecordRuleEvaluationAction,
  RecordTaskAssignedAction,
  RecordTaskCreatedAction,
  RecordVariableAction,
} from "./actions.js";

export interface VerfahrensakteEngineExportOperations {
  openCaseOperation: (
    state: VerfahrensakteGlobalState,
    action: OpenCaseAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordVariableOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordVariableAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordRuleEvaluationOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordRuleEvaluationAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordTaskCreatedOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordTaskCreatedAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordTaskAssignedOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordTaskAssignedAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordDecisionOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordDecisionAction,
    dispatch?: SignalDispatch,
  ) => void;
  closeCaseOperation: (
    state: VerfahrensakteGlobalState,
    action: CloseCaseAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordEngineEventOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordEngineEventAction,
    dispatch?: SignalDispatch,
  ) => void;
  recordEngineDeletionOperation: (
    state: VerfahrensakteGlobalState,
    action: RecordEngineDeletionAction,
    dispatch?: SignalDispatch,
  ) => void;
}
