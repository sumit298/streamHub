// The text to show the user for a failed API call.
// The server sends `error` either as a plain string or as
// { message, code, statusCode }; anything else falls back.
export function getApiErrorMessage(error: unknown, fallbackMessage: string): string {
  const serverError = (error as any)?.response?.data?.error;
  if (typeof serverError === "string") return serverError;
  if (typeof serverError?.message === "string") return serverError.message;
  return fallbackMessage;
}
