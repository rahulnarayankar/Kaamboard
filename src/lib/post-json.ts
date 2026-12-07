type JsonFailure = {
  ok: false;
  error: string;
  fields: Record<string, string>;
};

type JsonSuccess<T> = {
  ok: true;
  data: T;
};

export async function sendJson<T>(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  payload: unknown,
): Promise<JsonSuccess<T> | JsonFailure> {
  let response: Response;

  try {
    response = await fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return {
      ok: false,
      error: "The request could not be sent.",
      fields: {},
    };
  }

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string; fields?: Record<string, string> })
    | null;

  if (!response.ok) {
    return {
      ok: false,
      error: data?.error ?? "Something went wrong.",
      fields: data?.fields ?? {},
    };
  }

  return { ok: true, data: (data ?? {}) as T };
}

export function postJson<T>(path: string, payload: unknown) {
  return sendJson<T>(path, "POST", payload);
}
