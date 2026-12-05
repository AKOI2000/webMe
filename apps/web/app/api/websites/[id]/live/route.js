import { auth } from "@/lib/auth";
import { canViewWebsite } from "@/lib/websites";
import { getLive } from "@/lib/reports";

// Real-time panel and the "waiting for your first visit" state poll this.
// GET /api/websites/:id/live?env=production|development

export async function GET(request, { params }) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Sign in to see this website." }, { status: 401 });
  // Same answer for "doesn't exist" and "not yours".
  if (!(await canViewWebsite(session.user.id, id))) return Response.json({ error: "Website not found." }, { status: 404 });

  const env = new URL(request.url).searchParams.get("env") === "development" ? "development" : "production";
  const live = await getLive(id, env);
  return Response.json(live, { headers: { "Cache-Control": "no-store" } });
}
