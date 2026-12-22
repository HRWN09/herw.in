import { getSeaField } from "@/lib/sea";

/** The current KadalCast grid for the 3D sea. The page has a saved copy for when this is empty. */
export async function GET() {
  const field = await getSeaField();
  if (!field) return new Response(null, { status: 503 });
  return new Response(field as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/octet-stream",
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
