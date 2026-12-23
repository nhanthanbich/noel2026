import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface PublishPayload {
  config: unknown;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const { config } = (await req.json()) as PublishPayload;

    if (!config || typeof config !== "object") {
      return json({ error: "Invalid config" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Thử tối đa 5 lần để được slug 9 số không trùng.
    let slug: number | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = 100000000 + Math.floor(Math.random() * 900000000);
      const { error } = await supabase.from("cards").insert({ slug: candidate, config });
      if (!error) {
        slug = candidate;
        break;
      }
      if (error.code !== "23505") {
        return json({ error: error.message }, 500);
      }
    }

    if (slug === null) {
      return json({ error: "Could not generate a unique slug" }, 500);
    }

    return json({ slug });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
