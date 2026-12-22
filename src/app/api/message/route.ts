import { profile } from "@/content/site";

// Sends a note from the contact page to my inbox through Resend (resend.com).
// Needs RESEND_API_KEY. Without it the contact page offers the visitor's own mail app instead.

const MAX_TEXT = 1500;
const EMAIL = /^[^\s@<>()[\]"',;:\\]+@[^\s@<>()[\]"',;:\\]+\.[^\s@<>()[\]"',;:\\]{2,}$/;
const HOUR = 3_600_000;

// Slows one person down, and everyone together, so a crowd of bots can't flood the inbox.
// Each server keeps its own count, so this is a speed bump and not a wall.
const recent = new Map<string, number[]>();
let all: number[] = [];
function tooMany(who: string) {
  const now = Date.now();
  all = all.filter((t) => now - t < HOUR);
  if (all.length >= 40) return true;
  const times = (recent.get(who) ?? []).filter((t) => now - t < HOUR);
  if (times.length >= 5) return true;
  if (recent.size > 1000) recent.clear();
  recent.set(who, [...times, now]);
  all.push(now);
  return false;
}

const say = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status });

export async function POST(request: Request) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return say(503, "not set up");

  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) return say(403, "wrong site");

  if (Number(request.headers.get("content-length")) > 12_000) return say(413, "too long");
  const raw = await request.text();
  if (raw.length > 12_000) return say(413, "too long");
  let body: Record<string, unknown>;
  try {
    body = Object(JSON.parse(raw));
  } catch {
    return say(400, "not readable");
  }
  if (body.website) return say(200); // a field people never see, so only bots fill it in

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const from = typeof body.from === "string" ? body.from.trim() : "";
  if (!text || text.length > MAX_TEXT) return say(400, "message");
  if (from.length > 254 || !EMAIL.test(from)) return say(400, "email");
  if (tooMany(request.headers.get("x-real-ip") ?? "unknown")) return say(429, "too many");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: "herw.in <onboarding@resend.dev>",
        to: [profile.email.toLowerCase()],
        reply_to: from,
        subject: `New message from ${from}`,
        text: `${text}\n\n--\nFrom ${from}, written on herw.in. Press reply to answer.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return say(200);
    console.error("Resend refused the message:", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("Resend could not be reached:", e);
  }
  return say(502, "not sent");
}
