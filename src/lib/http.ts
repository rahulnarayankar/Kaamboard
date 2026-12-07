import { ZodError } from "zod";
import { AuthError } from "@/lib/errors";

export async function readJson(request: Request) {
  const text = await request.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AuthError("The request body must be JSON.", 400);
  }
}

export function jsonFromError(error: unknown) {
  if (error instanceof AuthError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};

    for (const issue of error.issues) {
      const key = issue.path[0];

      if (typeof key === "string" && !fields[key]) {
        fields[key] = issue.message;
      }
    }

    return Response.json(
      { error: "Check the form and try again.", fields },
      { status: 400 },
    );
  }

  console.error(error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
