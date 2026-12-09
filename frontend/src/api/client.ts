export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function friendly(error: { msg?: string; type?: string }): string {
  if (error.type === "missing" || error.type === "string_too_short" || error.type === "string_type")
    return "This is required";
  if (error.type?.startsWith("int_") || error.type?.startsWith("date_")) return "Enter a valid value";
  return (error.msg ?? "Enter a valid value").replace(/^Value error, /, "");
}

export async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the Accountable server. Check that it is running.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fieldErrors: Record<string, string> = {};
    let message = "Something went wrong. Try again.";
    if (Array.isArray(data?.detail)) {
      for (const e of data.detail) {
        const field = e.loc?.[e.loc.length - 1];
        if (typeof field === "string" && !(field in fieldErrors)) fieldErrors[field] = friendly(e);
      }
      message = Object.values(fieldErrors)[0] ?? message;
    } else if (typeof data?.detail === "string") {
      message = data.detail;
    }
    throw new ApiError(res.status, message, fieldErrors);
  }
  return data as T;
}

export const get = <T>(url: string) => request<T>("GET", url);
export const post = <T>(url: string, body?: unknown) => request<T>("POST", url, body ?? {});
export const put = <T>(url: string, body: unknown) => request<T>("PUT", url, body);
export const patch = <T>(url: string, body: unknown) => request<T>("PATCH", url, body);
export const del = (url: string) => request<void>("DELETE", url);
