// Adds one flashcard. Called by the Siri shortcut, which can't log in like the
// website does. It can only add cards, never read, change or delete them.
//
// Needs a secret named FLASHCARD_CODE (Supabase: Edge Functions > Secrets).
// The caller sends the same value in the x-flashcard-code header.
// Replies in plain text, so that the shortcut can show or speak the answer.

const MAX_LENGTH = 500;

const reply = (message, status = 200) =>
  new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });

// Compares hashes, so response times reveal nothing about the code
async function sameCode(a, b) {
  const hash = async (text) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

// Supabase provides this key to the function. It must never leave the server.
function secretKey() {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  return (keys && JSON.parse(keys).default) || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply("Use POST.", 405);

  const code = Deno.env.get("FLASHCARD_CODE");
  if (!code) return reply("FLASHCARD_CODE is not set in Supabase.", 500);
  if (!(await sameCode(request.headers.get("x-flashcard-code") ?? "", code))) {
    return reply("Wrong flashcard code.", 401);
  }

  const body = await request.json().catch(() => null);
  const card = {};
  for (const column of ["French", "English", "German", "Explanation"]) {
    const value = body?.[column];
    card[column] = typeof value === "string" ? value.trim() || null : null;
    if (card[column]?.length > MAX_LENGTH) return reply(`${column} is too long.`, 400);
  }
  if (!card.French || (!card.English && !card.German)) {
    return reply("French and at least one translation are required.", 400);
  }

  const key = secretKey();
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  };
  // Older keys are JWTs and must be sent here too; new sb_secret_ keys must not
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;

  const result = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/French`, {
    method: "POST",
    headers,
    body: JSON.stringify(card),
  });
  if (!result.ok) {
    console.error("Insert failed:", result.status, await result.text());
    return reply("Could not save the flashcard.", 500);
  }
  return reply(`Added ${card.French}: ${card.English ?? card.German}`);
});
