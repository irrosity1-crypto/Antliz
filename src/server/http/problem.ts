import { NextResponse } from "next/server";
import type { ZodError } from "zod";

// RFC 9457 problem+json responses. Raw internals never reach the client.

type ProblemBody = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: Record<string, string[]>;
};

function respond(body: ProblemBody) {
  return NextResponse.json(body, {
    status: body.status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

export const problem = {
  validation(error: ZodError) {
    const { formErrors, fieldErrors } = error.flatten();
    const fields = fieldErrors as Record<string, string[]>;
    // Most screens show only `detail`, so without one every rejected form read as
    // "Something went wrong" and the actual reason never reached the person.
    // Whole-object rules (a `.refine`) land in formErrors and name no field.
    const [field, messages] = Object.entries(fields)[0] ?? [];
    const detail = formErrors[0] ?? (field ? `${field}: ${messages?.[0]}` : undefined);
    return respond({
      type: "about:blank",
      title: "Invalid input",
      status: 422,
      detail,
      errors: fields,
    });
  },
  badRequest(detail: string) {
    return respond({ type: "about:blank", title: "Bad request", status: 400, detail });
  },
  unauthorized(detail = "Sign in to continue.") {
    return respond({ type: "about:blank", title: "Unauthorized", status: 401, detail });
  },
  forbidden(detail = "You don't have access to that.") {
    return respond({ type: "about:blank", title: "Forbidden", status: 403, detail });
  },
  notFound(detail = "Not found.") {
    return respond({ type: "about:blank", title: "Not found", status: 404, detail });
  },
  conflict(detail: string) {
    return respond({ type: "about:blank", title: "Conflict", status: 409, detail });
  },
  tooMany(detail = "Too many attempts. Try again in a little while.") {
    return respond({ type: "about:blank", title: "Too many requests", status: 429, detail });
  },
  internal() {
    return respond({
      type: "about:blank",
      title: "Something went wrong",
      status: 500,
      detail: "Nothing was lost. Please try again.",
    });
  },
};
