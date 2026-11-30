// Typed fetch wrapper. Every API error in this product is problem+json, so the
// UI always has a human sentence to show and never a raw status code.
import { APP_NAME } from "@/lib/brand";

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const FALLBACK: Record<number, string> = {
  401: "Please sign in to continue.",
  403: "You don't have access to that.",
  404: "We couldn't find that.",
  429: "Too many attempts. Try again in a little while.",
};

export async function api<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      ...rest,
      headers: {
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...rest.headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, `We couldn't reach ${APP_NAME}. Check your connection.`);
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      (body?.detail as string | undefined) ??
      FALLBACK[res.status] ??
      "Something went wrong. Nothing was lost — please try again.";
    throw new ApiError(res.status, detail, (body?.errors as FieldErrors) ?? {});
  }
  return body as T;
}
