export type ErrorCode = "TASK_NOT_FOUND" | "MISSING_ACTOR";

export interface ReducerError {
  errorCode: ErrorCode;
}

export class TaskNotFoundError extends Error implements ReducerError {
  errorCode = "TASK_NOT_FOUND" as ErrorCode;
  constructor(message = "TaskNotFoundError") {
    super(message);
  }
}

export class MissingActorError extends Error implements ReducerError {
  errorCode = "MISSING_ACTOR" as ErrorCode;
  constructor(message = "MissingActorError") {
    super(message);
  }
}

export const errors = {
  RecordTaskAssigned: { TaskNotFoundError },

  RecordDecision: { TaskNotFoundError, MissingActorError },
};
