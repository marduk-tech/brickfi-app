"use client";

import { useQuery } from "@tanstack/react-query";
import { Modal, Typography } from "antd";
import { Loader } from "@/components/common/loader";
import { getProjectIvyMedia } from "@/queries/ivy-homes";
import { FONT_SIZE } from "@/theme/style-constants";
import IvyListingGallery from "./ivy-listing-gallery";

interface IvyListingGalleryModalProps {
  /** originalProjectId of the project whose Ivy listings to show; null = closed */
  projectId: string | null;
  projectName?: string;
  onClose: () => void;
}

// Photos and staging videos of a project's Ivy Homes listings, opened from a
// project card's blue status tag (see brick-chat-results.tsx) - same modal as
// "See All" in the brick360 report (brick360-inline.tsx's MediaTab modal),
// with IvyListingGallery (one filter per listing) inside.
export default function IvyListingGalleryModal({
  projectId,
  projectName,
  onClose,
}: IvyListingGalleryModalProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["project-ivy-media", projectId],
    queryFn: () => getProjectIvyMedia(projectId as string),
    enabled: !!projectId,
    // Ivy's listings change slowly; the backend caches them for 5 minutes
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return (
    <Modal
      open={!!projectId}
      onCancel={onClose}
      footer={null}
      title={
        <Typography.Text style={{ fontSize: FONT_SIZE.HEADING_3, fontWeight: 500 }}>
          {projectName ? `${projectName} on Ivy Homes` : "Ivy Homes listings"}
        </Typography.Text>
      }
      width={900}
      // same placement and body cap as the brick360 gallery modal
      style={{ top: 50 }}
      destroyOnHidden
      styles={{
        body: {
          maxHeight: "min(600px, calc(100vh - 125px))",
          overflowY: "auto",
          scrollbarWidth: "none",
        },
      }}
    >
      {isLoading ? (
        <Loader />
      ) : isError ? (
        <Typography.Text type="secondary">
          Couldn&apos;t load the Ivy Homes listings. Please try again.
        </Typography.Text>
      ) : (
        <IvyListingGallery listings={data?.listings || []} />
      )}
    </Modal>
  );
}
