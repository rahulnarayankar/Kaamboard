import { ZodError } from "zod";
import { requireCurrentUser, type Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/origin";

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

type RouteParams = Record<string, string>;

type ActorContext<P extends RouteParams> = {
  request: Request;
  actor: Actor;
  params: P;
};

type MutationContext<P extends RouteParams> = ActorContext<P> & {
  body: unknown;
};

type RouteContext<P extends RouteParams> = {
  params: Promise<P>;
};

/** Authenticated GET/HEAD helper — session required, origin not checked. */
export function withActor<P extends RouteParams = RouteParams>(
  handler: (context: ActorContext<P>) => Promise<Response>,
) {
  return async (request: Request, context?: RouteContext<P>) => {
    try {
      const actor = await requireCurrentUser();
      const params = (context ? await context.params : {}) as P;
      return await handler({ request, actor, params });
    } catch (error) {
      return jsonFromError(error);
    }
  };
}

/** Authenticated mutation helper — session + same-origin + JSON body. */
export function withMutation<P extends RouteParams = RouteParams>(
  handler: (context: MutationContext<P>) => Promise<Response>,
) {
  return async (request: Request, context?: RouteContext<P>) => {
    try {
      const actor = await requireCurrentUser();
      assertSameOrigin(request);
      const params = (context ? await context.params : {}) as P;
      const body = await readJson(request);
      return await handler({ request, actor, params, body });
    } catch (error) {
      return jsonFromError(error);
    }
  };
}
