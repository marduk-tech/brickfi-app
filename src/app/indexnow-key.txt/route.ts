// IndexNow key file (https://www.indexnow.org/documentation). The SEO
// system in livinzy-homes-services submits changed www.brickfi.in URLs to
// IndexNow with keyLocation pointing here; search engines fetch this file
// to check the key. Set INDEXNOW_KEY to the same value in both apps.
export function GET() {
  const key = process.env.INDEXNOW_KEY;
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
