import { BrickChatMaintenanceGate } from "@/components/common/brickchat-maintenance";
import { getLvnzyProjectDisplayCard } from "@/queries/lvnzy-projects";
import { Metadata } from "next";
import BrickChatClient from "../brickchat/brickchat-client";
import { metadata as brickchatMetadata } from "../brickchat/metadata";

const SITE_URL = "https://www.brickfi.in";

interface AppProjectPageProps {
  params: Promise<{ projectRef: string }>;
}

// What a shared /app/<projectRef> link previews as: the project's name, micro
// pocket and image. Falls back to brickchat's own when the project isn't found
// or can't be fetched.
export async function generateMetadata({
  params,
}: AppProjectPageProps): Promise<Metadata> {
  const { projectRef } = await params;
  const project = await getLvnzyProjectDisplayCard(
    decodeURIComponent(projectRef),
    true,
  ).catch((err) => {
    console.error(`link preview of ${projectRef} failed:`, err);
    return null;
  });
  const name = project?.projectName;
  if (!project || !name) return brickchatMetadata;

  const title = [name, project.projectMicroPocket].filter(Boolean).join(", ");
  const description = `Detailed assessment for ${name} including RERA details, price assessment, location dynamics and more.`;
  const url = `${SITE_URL}/app/${encodeURIComponent(project.projectSlug || projectRef)}`;
  // through our own route, which serves it with an image content type
  const images = project.projectImage
    ? [{ url: `${url}/preview-image`, alt: name }]
    : brickchatMetadata.openGraph?.images;

  return {
    ...brickchatMetadata,
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...brickchatMetadata.openGraph,
      title,
      description,
      // some crawlers read the preview from this url instead of the shared one
      url,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

// /app/<projectRef> - the chat page with a project (lvnzyProjectId, slug or
// originalProjectId) opened in the inline 360 view: taken from the user's
// pinned projects if it's one of them, otherwise fetched and saved to their
// default collection (see BrickChatCore's projectRef). Static /app/* routes
// (brickchat, profile, brick360, ...) take precedence over this segment.
export default async function AppProjectPage({ params }: AppProjectPageProps) {
  const { projectRef } = await params;
  return (
    <BrickChatMaintenanceGate>
      <BrickChatClient projectRef={decodeURIComponent(projectRef)} />
    </BrickChatMaintenanceGate>
  );
}
