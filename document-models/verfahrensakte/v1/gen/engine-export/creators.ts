/**
 * WARNING: DO NOT EDIT
 * This file is auto-generated and updated by codegen
 */
import { createAction } from "document-model";
import {
  CloseCaseInputSchema,
  OpenCaseInputSchema,
  RecordDecisionInputSchema,
  RecordEngineDeletionInputSchema,
  RecordEngineEventInputSchema,
  RecordRuleEvaluationInputSchema,
  RecordTaskAssignedInputSchema,
  RecordTaskCreatedInputSchema,
  RecordVariableInputSchema,
} from "../schema/zod.js";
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

export const openCase = (input: OpenCaseInput) =>
  createAction<OpenCaseAction>(
    "OPEN_CASE",
    { ...input },
    undefined,
    OpenCaseInputSchema,
    "global",
  );

export const recordVariable = (input: RecordVariableInput) =>
  createAction<RecordVariableAction>(
    "RECORD_VARIABLE",
    { ...input },
    undefined,
    RecordVariableInputSchema,
    "global",
  );

export const recordRuleEvaluation = (input: RecordRuleEvaluationInput) =>
  createAction<RecordRuleEvaluationAction>(
    "RECORD_RULE_EVALUATION",
    { ...input },
    undefined,
    RecordRuleEvaluationInputSchema,
    "global",
  );

export const recordTaskCreated = (input: RecordTaskCreatedInput) =>
  createAction<RecordTaskCreatedAction>(
    "RECORD_TASK_CREATED",
    { ...input },
    undefined,
    RecordTaskCreatedInputSchema,
    "global",
  );

export const recordTaskAssigned = (input: RecordTaskAssignedInput) =>
  createAction<RecordTaskAssignedAction>(
    "RECORD_TASK_ASSIGNED",
    { ...input },
    undefined,
    RecordTaskAssignedInputSchema,
    "global",
  );

export const recordDecision = (input: RecordDecisionInput) =>
  createAction<RecordDecisionAction>(
    "RECORD_DECISION",
    { ...input },
    undefined,
    RecordDecisionInputSchema,
    "global",
  );

export const closeCase = (input: CloseCaseInput) =>
  createAction<CloseCaseAction>(
    "CLOSE_CASE",
    { ...input },
    undefined,
    CloseCaseInputSchema,
    "global",
  );

export const recordEngineEvent = (input: RecordEngineEventInput) =>
  createAction<RecordEngineEventAction>(
    "RECORD_ENGINE_EVENT",
    { ...input },
    undefined,
    RecordEngineEventInputSchema,
    "global",
  );

export const recordEngineDeletion = (input: RecordEngineDeletionInput) =>
  createAction<RecordEngineDeletionAction>(
    "RECORD_ENGINE_DELETION",
    { ...input },
    undefined,
    RecordEngineDeletionInputSchema,
    "global",
  );
