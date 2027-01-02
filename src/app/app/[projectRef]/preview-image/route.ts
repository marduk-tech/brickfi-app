import { getLvnzyProjectDisplayCard } from "@/queries/lvnzy-projects";

// S3 has the project images as application/octet-stream, which link preview
// crawlers can refuse, so the type is read from the file's first bytes
const imageTypeOf = (bytes: Buffer): string | null => {
  if (bytes.toString("latin1", 0, 4) === "RIFF") return "image/webp";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.toString("latin1", 1, 4) === "PNG") return "image/png";
  return null;
};

// /app/<projectRef>/preview-image - the project's image for link previews (see
// generateMetadata in ../page.tsx)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectRef: string }> },
) {
  const { projectRef } = await params;
  try {
    const project = await getLvnzyProjectDisplayCard(
      decodeURIComponent(projectRef),
      true,
    );
    if (!project?.projectImage) return new Response(null, { status: 404 });

    const res = await fetch(project.projectImage, { cache: "no-store" });
    if (!res.ok) throw new Error(`image answered ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    const type = imageTypeOf(bytes);
    if (!type) throw new Error("not a webp, jpeg or png image");

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch (err) {
    console.error(`preview image of ${projectRef} failed:`, err);
    return new Response(null, { status: 502 });
  }
}
