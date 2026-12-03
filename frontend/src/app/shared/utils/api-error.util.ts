// Pulls a human-readable message out of an HttpErrorResponse, whichever shape the API
// used.
//
// This app's services return their own failures as { errors: ["..."] } - a flat array.
// But ASP.NET's own model validation (a [Required], a [Range], an IValidatableObject)
// short-circuits BEFORE the controller and returns ProblemDetails instead, where errors
// is an object keyed by field name: { errors: { ExpiryDate: ["Expiry date cannot be in
// the past."] } }.
//
// Reading only errors[0] finds nothing in that second shape, so every model-validation
// failure surfaced to the admin as a bare "Failed to save..." with the actual reason
// sitting unread in the response body. That is not a cosmetic problem: it is the
// difference between "fix the date" and an admin with no idea why saving does nothing.
export function apiErrorMessage(err: unknown, fallback: string): string {
  const body = (err as { error?: unknown })?.error;
  if (!body || typeof body !== 'object') {
    return fallback;
  }

  const errors = (body as { errors?: unknown }).errors;

  // This app's own shape.
  if (Array.isArray(errors)) {
    const first = errors.find((e) => typeof e === 'string' && e.trim());
    return (first as string) ?? fallback;
  }

  // ProblemDetails: an object of field -> string[]. Joined rather than first-only,
  // because a form can fail two rules at once and showing one leaves the admin fixing
  // them one round trip at a time.
  if (errors && typeof errors === 'object') {
    const messages = Object.values(errors as Record<string, unknown>)
      .flatMap((v) => (Array.isArray(v) ? v : [v]))
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

    if (messages.length > 0) {
      return messages.join(' ');
    }
  }

  // ProblemDetails with no field errors still carries a title (e.g. a 500 handler).
  const title = (body as { title?: unknown }).title;
  return typeof title === 'string' && title.trim() ? title : fallback;
}
