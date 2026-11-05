import type { Reducer, StateReducer } from "document-model";
import { createReducer, isDocumentAction } from "document-model";
import type { VerfahrensaktePHState } from "document-models/verfahrensakte/v1";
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
} from "./engine-export/actions.js";

import { verfahrensakteEngineExportOperations } from "../src/reducers/engine-export.js";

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
} from "./schema/zod.js";

const schemaMemo = new Map<() => unknown, unknown>();

function memoizedSchema<T>(makeSchema: () => T): T {
  let schema = schemaMemo.get(makeSchema) as T | undefined;
  if (schema === undefined) {
    schema = makeSchema();
    schemaMemo.set(makeSchema, schema);
  }
  return schema;
}

const stateReducer: StateReducer<VerfahrensaktePHState> = (
  state,
  action,
  dispatch,
) => {
  if (isDocumentAction(action)) {
    return state;
  }
  switch (action.type) {
    case "OPEN_CASE": {
      memoizedSchema(OpenCaseInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.openCaseOperation(
        state.global,
        action as OpenCaseAction,
        dispatch,
      );

      break;
    }

    case "RECORD_VARIABLE": {
      memoizedSchema(RecordVariableInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordVariableOperation(
        state.global,
        action as RecordVariableAction,
        dispatch,
      );

      break;
    }

    case "RECORD_RULE_EVALUATION": {
      memoizedSchema(RecordRuleEvaluationInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordRuleEvaluationOperation(
        state.global,
        action as RecordRuleEvaluationAction,
        dispatch,
      );

      break;
    }

    case "RECORD_TASK_CREATED": {
      memoizedSchema(RecordTaskCreatedInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordTaskCreatedOperation(
        state.global,
        action as RecordTaskCreatedAction,
        dispatch,
      );

      break;
    }

    case "RECORD_TASK_ASSIGNED": {
      memoizedSchema(RecordTaskAssignedInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordTaskAssignedOperation(
        state.global,
        action as RecordTaskAssignedAction,
        dispatch,
      );

      break;
    }

    case "RECORD_DECISION": {
      memoizedSchema(RecordDecisionInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordDecisionOperation(
        state.global,
        action as RecordDecisionAction,
        dispatch,
      );

      break;
    }

    case "CLOSE_CASE": {
      memoizedSchema(CloseCaseInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.closeCaseOperation(
        state.global,
        action as CloseCaseAction,
        dispatch,
      );

      break;
    }

    case "RECORD_ENGINE_EVENT": {
      memoizedSchema(RecordEngineEventInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordEngineEventOperation(
        state.global,
        action as RecordEngineEventAction,
        dispatch,
      );

      break;
    }

    case "RECORD_ENGINE_DELETION": {
      memoizedSchema(RecordEngineDeletionInputSchema).parse(action.input);

      verfahrensakteEngineExportOperations.recordEngineDeletionOperation(
        state.global,
        action as RecordEngineDeletionAction,
        dispatch,
      );

      break;
    }

    default:
      return state;
  }
};

export const reducer: Reducer<VerfahrensaktePHState> =
  createReducer(stateReducer);
