import { auth } from "@/lib/auth";
import { canViewWebsite } from "@/lib/websites";
import { getRecentEvents, getRejections } from "@/lib/debug";

// The Debug page polls this.
// GET /api/websites/:id/debug?after=<event id>&env=production|development&debug=0|1

export async function GET(request, { params }) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Sign in to see this website." }, { status: 401 });
  if (!(await canViewWebsite(session.user.id, id))) return Response.json({ error: "Website not found." }, { status: 404 });

  const search = new URL(request.url).searchParams;
  const env = ["production", "development"].includes(search.get("env")) ? search.get("env") : null;
  const [events, rejections] = await Promise.all([
    getRecentEvents(id, { env, debugOnly: search.get("debug") !== "0", after: search.get("after") ?? "0" }),
    getRejections(id),
  ]);
  return Response.json({ events, rejections }, { headers: { "Cache-Control": "no-store" } });
}
