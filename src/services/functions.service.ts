import { FirebaseError } from "firebase/app";
import { httpsCallable } from "firebase/functions";
import { getFirebaseFunctions } from "@/lib/firebase";

export class AppError extends Error {
  code: string;
  constructor(message: string, code = "app/error") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

function friendlyFunctionMessage(error: FirebaseError): string {
  const message = error.message || "";
  if (message.includes("internal") || error.code === "functions/internal") {
    return "The server could not complete this request. Please try again. If the problem persists, contact the library administrator.";
  }
  if (error.code === "functions/unauthenticated") return "Please sign in to continue.";
  if (error.code === "functions/permission-denied") return "You do not have permission to perform this action.";
  if (error.code === "functions/not-found") return "The requested record could not be found.";
  if (error.code === "functions/unavailable") return "The service is temporarily unavailable. Check your connection and try again.";
  return message.replace(/^Firebase:\s*/i, "").replace(/\s*\(functions\/[a-z-]+\)\.?$/i, "").trim() || "The request failed.";
}

export async function callFunction<TInput extends Record<string, unknown>, TOutput>(
  name: string,
  input: TInput,
): Promise<TOutput> {
  try {
    const callable = httpsCallable<TInput, TOutput>(getFirebaseFunctions(), name);
    const result = await callable(input);
    return result.data;
  } catch (error) {
    if (error instanceof FirebaseError) {
      throw new AppError(friendlyFunctionMessage(error), error.code);
    }
    throw error;
  }
}

export function mapFirebaseError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "An account with this email address already exists.";
      case "auth/invalid-email":
        return "Please enter a valid email address.";
      case "auth/weak-password":
        return "Your password is too weak. Use at least 8 characters with letters and numbers.";
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "The email address or password is incorrect.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      case "auth/network-request-failed":
        return "A network error occurred. Check your connection and try again.";
      case "auth/requires-recent-login":
        return "Please sign in again before making this change.";
      case "auth/email-not-verified":
        return "Please verify your email address first.";
      case "permission-denied":
        return "You do not have permission to access this record.";
      case "unavailable":
        return "The database is currently unavailable. Check your connection and try again.";
      default:
        return error.message.replace(/^Firebase:\s*/i, "");
    }
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
