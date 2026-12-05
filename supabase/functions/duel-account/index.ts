const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status, body) => Response.json(body, { status, headers });
const failure = (status, code) => reply(status, { code });
const usernamePattern = /^[a-z0-9_]{3,24}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder = new TextEncoder();

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return failure(405, "method");
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) {
    return failure(415, "invalid_request");
  }

  const url = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publicKey || !serviceKey) return failure(503, "unavailable");

  const body = await request.json().catch(() => null);
  const action = body?.action;
  if (action !== "register" && action !== "sign_in") return failure(400, "invalid_request");

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const ownerUsername = (Deno.env.get("HUB_USERNAME") || "Toma").trim().toLowerCase();
  const registering = action === "register";
  const call = (path, payload, key = publicKey) => fetch(url + path, {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const lookup = async () => {
    const response = await call("/rest/v1/rpc/playmat_duel_account_email", { account_username: username }, serviceKey);
    if (!response.ok) throw new Error("Account lookup failed");
    return response.json();
  };

  try {
    let email;
    if (registering) {
      if (!usernamePattern.test(username)) return failure(400, "invalid_username");
      if (username === ownerUsername || await lookup()) return failure(409, "username_taken");
      email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (email.length > 254 || !emailPattern.test(email)) return failure(400, "invalid_email");
      if ([...password].length < 8 || encoder.encode(password).length > 72) {
        return failure(400, "invalid_password");
      }
      const response = await call("/auth/v1/admin/users", {
        email, password, email_confirm: true, app_metadata: { duel_username: username },
      }, serviceKey);
      if (!response.ok) {
        if ([400, 409, 422].includes(response.status)) return failure(400, "account_details");
        if (response.status === 429) return failure(429, "try_later");
        if (await lookup()) return failure(409, "username_taken");
        return failure(503, "unavailable");
      }
    } else {
      if (!password || password.length > 1024) return failure(401, "credentials");
      if (username === ownerUsername) email = Deno.env.get("HUB_OWNER_EMAIL")?.trim();
      else if (usernamePattern.test(username)) email = await lookup();
      if (!email) return failure(401, "credentials");
    }

    try {
      const response = await call("/auth/v1/token?grant_type=password", { email, password });
      if (!response.ok) {
        if (registering) return failure(503, "account_created");
        if (response.status === 429) return failure(429, "try_later");
        return failure(response.status >= 500 ? 503 : 401, response.status >= 500 ? "unavailable" : "credentials");
      }
      const { access_token, refresh_token, expires_at, expires_in, user } = await response.json();
      if (!access_token || !refresh_token || !user?.id) throw new Error("Authentication returned no session");
      return reply(200, { access_token, refresh_token, expires_at, expires_in, user: { id: user.id } });
    } catch {
      return failure(503, registering ? "account_created" : "unavailable");
    }
  } catch {
    return failure(503, "unavailable");
  }
});
