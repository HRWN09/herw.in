import { getPhoneForecast, phoneTable } from "@/lib/phone";
import { phonePage } from "@/lib/phonePage";

/** KadalCast's phone version: plain HTML with the forecast already in it, so it works before (or without) JavaScript. */
export async function GET() {
  return new Response(phonePage(phoneTable(await getPhoneForecast())), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, stale-while-revalidate=86400" },
  });
}
