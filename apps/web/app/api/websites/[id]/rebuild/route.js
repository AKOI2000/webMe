import { auth } from "@/lib/auth";
import { canViewWebsite } from "@/lib/websites";
import { getFreshness, manualRebuildAllowed, rebuildNow } from "@/lib/freshness";

// GET  /api/websites/:id/rebuild   { rebuiltAt, waiting }: polled so reports refresh themselves after the cron
// POST /api/websites/:id/rebuild   rebuild now (local development only, see lib/freshness.js)

async function allowed(request, params) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Sign in to see this website." }, { status: 401 });
  if (!(await canViewWebsite(session.user.id, id))) return Response.json({ error: "Website not found." }, { status: 404 });
  return null;
}

const noStore = { "Cache-Control": "no-store" };

export async function GET(request, { params }) {
  const refused = await allowed(request, params);
  if (refused) return refused;
  const { id } = await params;
  return Response.json(await getFreshness(id), { headers: noStore });
}

export async function POST(request, { params }) {
  const refused = await allowed(request, params);
  if (refused) return refused;
  if (!manualRebuildAllowed()) {
    return Response.json({ error: "Reports rebuild automatically every 10 minutes here." }, { status: 403 });
  }
  try {
    await rebuildNow();
    const { id } = await params;
    return Response.json(await getFreshness(id), { headers: noStore });
  } catch (error) {
    console.error("manual rebuild failed", error);
    return Response.json({ error: "The rebuild failed. Check the server log." }, { status: 500 });
  }
}
