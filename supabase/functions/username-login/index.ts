// This endpoint runs before sign-in. Supabase Auth verifies the existing password.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const failure = (status: number) => Response.json({ error: "Sign-in unavailable or credentials incorrect." }, { status, headers });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return failure(405);
  const email = Deno.env.get("HUB_OWNER_EMAIL")?.trim();
  const username = (Deno.env.get("HUB_USERNAME") || "Toma").trim().toLowerCase();
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!email || !url || !key) return failure(503);
  const body = await request.json().catch(() => null);
  if (typeof body?.username !== "string" || body.username.trim().toLowerCase() !== username ||
      typeof body.password !== "string" || !body.password) return failure(401);
  try {
    const upstream = await fetch(url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: body.password }),
    });
    if (!upstream.ok) return failure(upstream.status === 429 ? 429 : upstream.status >= 500 ? 503 : 401);
    const { access_token, refresh_token, expires_at, expires_in, user } = await upstream.json();
    return Response.json({ access_token, refresh_token, expires_at, expires_in, user: { id: user.id } }, { headers });
  } catch {
    return failure(503);
  }
});
