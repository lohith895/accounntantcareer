export interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
  } | string;
  message?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export async function apiFetch<T = unknown>(
  input: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });

  const text = await response.text();
  let data: (T & ApiErrorEnvelope) | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as T & ApiErrorEnvelope;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const envelope = data?.error;
    if (envelope && typeof envelope === "object") {
      throw new ApiError(
        envelope.message || `Request failed with status ${response.status}`,
        response.status,
        envelope.code,
        envelope.details,
        envelope.requestId,
      );
    }

    const fallbackMessage =
      (typeof envelope === "string" ? envelope : undefined) ||
      data?.message ||
      `Request failed with status ${response.status}`;

    throw new ApiError(fallbackMessage, response.status);
  }

  return (data ?? ({} as T)) as T;
}
