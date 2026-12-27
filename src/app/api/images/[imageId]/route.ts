import { query } from "@/lib/db";

/** Serves review photos stored in Postgres (BYTEA) with immutable caching. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ imageId: string }> }
) {
  const { imageId: rawId } = await params;
  const imageId = Number(rawId);
  if (!Number.isInteger(imageId) || imageId <= 0) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const rows = await query<{ mime: string; data: Buffer }>(
      `SELECT mime, data FROM review_images WHERE image_id = $1`,
      [imageId]
    );
    const row = rows[0];
    if (!row) return new Response("Not found", { status: 404 });

    const body = new Uint8Array(row.data);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": row.mime,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    console.error("Image fetch failed:", error);
    return new Response("Not found", { status: 404 });
  }
}
