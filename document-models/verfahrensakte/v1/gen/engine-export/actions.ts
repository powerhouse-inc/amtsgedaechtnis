/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import type { Action } from "document-model";
import type {
  CloseCaseInput,
  OpenCaseInput,
  RecordDecisionInput,
  RecordEngineDeletionInput,
  RecordEngineEventInput,
  RecordRuleEvaluationInput,
  RecordTaskAssignedInput,
  RecordTaskCreatedInput,
  RecordVariableInput,
} from "../types.js";

export type OpenCaseAction = Action & {
  type: "OPEN_CASE";
  input: OpenCaseInput;
};
export type RecordVariableAction = Action & {
  type: "RECORD_VARIABLE";
  input: RecordVariableInput;
};
export type RecordRuleEvaluationAction = Action & {
  type: "RECORD_RULE_EVALUATION";
  input: RecordRuleEvaluationInput;
};
export type RecordTaskCreatedAction = Action & {
  type: "RECORD_TASK_CREATED";
  input: RecordTaskCreatedInput;
};
export type RecordTaskAssignedAction = Action & {
  type: "RECORD_TASK_ASSIGNED";
  input: RecordTaskAssignedInput;
};
export type RecordDecisionAction = Action & {
  type: "RECORD_DECISION";
  input: RecordDecisionInput;
};
export type CloseCaseAction = Action & {
  type: "CLOSE_CASE";
  input: CloseCaseInput;
};
export type RecordEngineEventAction = Action & {
  type: "RECORD_ENGINE_EVENT";
  input: RecordEngineEventInput;
};
export type RecordEngineDeletionAction = Action & {
  type: "RECORD_ENGINE_DELETION";
  input: RecordEngineDeletionInput;
};

export type VerfahrensakteEngineExportAction =
  | OpenCaseAction
  | RecordVariableAction
  | RecordRuleEvaluationAction
  | RecordTaskCreatedAction
  | RecordTaskAssignedAction
  | RecordDecisionAction
  | CloseCaseAction
  | RecordEngineEventAction
  | RecordEngineDeletionAction;
