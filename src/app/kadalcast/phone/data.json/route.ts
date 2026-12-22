import { getPhoneForecast } from "@/lib/phone";

export async function GET() {
  return Response.json(await getPhoneForecast(), { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=86400" } });
}
