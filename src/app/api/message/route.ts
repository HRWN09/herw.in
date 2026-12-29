import { profile } from "@/content/site";

// Sends a note from the contact page to my inbox through Resend (resend.com).
// Needs RESEND_API_KEY. Without it the contact page offers the visitor's own mail app instead.

const MAX_TEXT = 1500;
// Plain letters only: look-alike and invisible characters could dress one address up as another.
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9-]+\.)+[a-z0-9-]{2,}$/i;
// Characters nobody types: control codes, and marks that flip the direction text is read in.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const HOUR = 3_600_000;

/** One home or phone gets a whole block of IPv6 addresses, so the block (its first 4 groups) counts as one sender. */
function network(ip: string) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [left, right] = ip.split("::").map((side) => side.split(":").filter(Boolean));
  const gap = right ? Array(Math.max(0, 8 - left.length - right.length)).fill("0") : [];
  return [...left, ...gap, ...(right ?? [])].slice(0, 4).map((group) => parseInt(group, 16)).join(":");
}

// Slows one person down, and everyone together, so a crowd of bots can't flood the inbox.
// Each server keeps its own count, so this is a speed bump and not a wall.
let recent: { who: string; at: number }[] = [];
function tooMany(who: string) {
  const now = Date.now();
  recent = recent.filter((sent) => now - sent.at < HOUR);
  if (recent.length >= 40 || recent.filter((sent) => sent.who === who).length >= 5) return true;
  recent.push({ who, at: now });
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

  const text = typeof body.text === "string" ? body.text.replace(HIDDEN, "").trim() : "";
  const from = typeof body.from === "string" ? body.from.trim() : "";
  if (!text || text.length > MAX_TEXT) return say(400, "message");
  if (from.length > 254 || !EMAIL.test(from)) return say(400, "email");
  if (tooMany(network(request.headers.get("x-real-ip") ?? "unknown"))) return say(429, "too many");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: "herw.in <onboarding@resend.dev>",
        to: [profile.email.toLowerCase()],
        reply_to: from,
        subject: `New message from ${from}`,
        text: `${text}\n\n--\nFrom ${from}, written on herw.in. Press reply to answer.\nThe sender typed that address and nothing checks it, so be careful with links and requests.`,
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
