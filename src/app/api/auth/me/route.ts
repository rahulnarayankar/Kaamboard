import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }

  return Response.json({ user });
}
