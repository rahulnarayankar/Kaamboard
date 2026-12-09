import bcrypt from "bcrypt";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { AuthError, isUniqueViolation } from "@/lib/errors";
import type { LoginInput, RegisterInput } from "@/lib/validation";
import { readEnv } from "@/lib/env";
import { canRegister, canViewWorkspace, type WorkspaceRole } from "@/lib/permissions";
import {
  SESSION_TTL_MS,
  createSessionToken,
  hashSessionToken,
} from "@/lib/session-token";

export const SESSION_COOKIE = "kaamboard_session";

export type Actor = {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  workspaceId: string;
  workspaceName: string;
};

type AccountRecord = {
  id: string;
  name: string;
  email: string;
  memberships: {
    role: WorkspaceRole;
    workspace: { id: string; name: string };
  }[];
};

export const accountInclude = {
  memberships: {
    include: { workspace: true },
  },
} as const;

let dummyPasswordHash: string | null = null;

async function invalidPasswordHash() {
  dummyPasswordHash ??= await bcrypt.hash("invalid-password", 12);
  return dummyPasswordHash;
}

export function toPublicUser(user: AccountRecord) {
  const membership = user.memberships[0];

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: membership?.role ?? null,
    workspaceId: membership?.workspace.id ?? null,
    workspaceName: membership?.workspace.name ?? null,
  };
}

/** Only allow same-origin relative paths for post-login redirects. */
export function safeNextPath(value: string | null | undefined, fallback = "/dashboard") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  if (value === "/login" || value.startsWith("/login?") || value === "/register" || value.startsWith("/register?")) {
    return fallback;
  }

  return value;
}

export async function requireCurrentUser(): Promise<Actor> {
  const user = await getCurrentUser();

  if (!user?.role || !user.workspaceId || !user.workspaceName) {
    throw new AuthError("Sign in to continue.", 401);
  }

  if (!canViewWorkspace(user.role)) {
    throw new AuthError("Sign in to continue.", 401);
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    workspaceId: user.workspaceId,
    workspaceName: user.workspaceName,
  };
}

/** Workspace shell gate: one redirect instead of per-page SignedOut panels. */
export async function requireWorkspaceActor(): Promise<Actor> {
  try {
    return await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) {
      const headerStore = await headers();
      const path = headerStore.get("x-kaamboard-pathname");
      const next = safeNextPath(path);
      redirect(`/login?next=${encodeURIComponent(next)}`);
    }

    throw error;
  }
}

export async function openSession(db: PrismaClient, userId: string) {
  return createSession(db, userId);
}

function sessionExpiry() {
  return new Date(Date.now() + SESSION_TTL_MS);
}

function cookieSecure() {
  return readEnv("APP_URL").startsWith("https://");
}

async function createSession(db: PrismaClient, userId: string) {
  const token = createSessionToken();
  const expiresAt = sessionExpiry();

  await db.session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export async function registerAccount(db: PrismaClient, input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(746001)");
      const userCount = await tx.user.count();

      if (!canRegister(userCount)) {
        throw new AuthError("Registration is closed.", 403);
      }

      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          memberships: {
            create: {
              role: "OWNER",
              workspace: {
                create: { name: input.workspaceName },
              },
            },
          },
        },
        include: accountInclude,
      });
      const session = await createSession(tx as unknown as PrismaClient, user.id);

      return {
        token: session.token,
        expiresAt: session.expiresAt,
        user: toPublicUser(user),
      };
    });
  } catch (error) {
    if (error instanceof AuthError) {
      throw error;
    }

    if (isUniqueViolation(error)) {
      throw new AuthError("Registration is closed.", 403);
    }

    throw error;
  }
}

export async function loginAccount(db: PrismaClient, input: LoginInput) {
  const user = await db.user.findUnique({ where: { email: input.email } });
  const passwordHash = user?.passwordHash ?? (await invalidPasswordHash());
  const matches = await bcrypt.compare(input.password, passwordHash);

  if (!user || !matches) {
    throw new AuthError("Email or password is incorrect.", 401);
  }

  const account = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    include: accountInclude,
  });
  const session = await createSession(db, user.id);

  return {
    token: session.token,
    expiresAt: session.expiresAt,
    user: toPublicUser(account),
  };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  });
}

async function readCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const { getPrisma } = await import("@/lib/db");
  const db = getPrisma();
  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { include: accountInclude } },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt <= new Date()) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return toPublicUser(session.user);
}

/** Request-scoped session lookup — dedupes layout + page + nested layouts. */
export const getCurrentUser = cache(readCurrentUser);

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return;
  }

  const { getPrisma } = await import("@/lib/db");
  await getPrisma().session.deleteMany({
    where: { tokenHash: hashSessionToken(token) },
  });
}
