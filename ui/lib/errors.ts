/**
 * @see https://v2.tauri.app/develop/calling-rust/#error-handling
 */
import { AppError, type ErrorCode } from "@/lib/app-error";

/** Codes of the errors of the app that the common interface can explain. */
const CODES: ErrorCode[] = [
  "changed",
  "denied",
  "exists",
  "invalidName",
  "notFound",
  "notText",
  "offline",
  "otherAccount",
  "signedOut",
];

/** Converts the code with which a command has failed to an error of the common interface. */
export function toAppError(cause: unknown): unknown {
  if (typeof cause !== "string") {
    return cause;
  }
  return new AppError(CODES.find((code) => code === cause) ?? "failed", {
    cause,
  });
}
