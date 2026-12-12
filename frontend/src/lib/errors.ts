import { ApiError } from "../api/client";

/** A message that is safe and useful to show to the user for any thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
