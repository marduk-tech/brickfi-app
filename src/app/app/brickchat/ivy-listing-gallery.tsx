"use client";

import { EyeOutlined } from "@ant-design/icons";
import { Flex, Image, Modal, Tag, Typography } from "antd";
import { useMemo, useState } from "react";
import HlsVideo from "@/components/common/hls-video";
import { rupeeAmountFormat } from "@/libs/lvnzy-helper";
import {
  IvyListing,
  IvyListingVideo,
  ivyHlsProxyUrl,
  ivyHlsRequestHeaders,
} from "@/queries/ivy-homes";
import { COLORS, FONT_SIZE } from "@/theme/style-constants";
import "@/theme/gallery.css";

// "3 BHK · Floor 13 · ₹2.0 Cr" - what tells one listing from another
export const ivyListingLabel = (listing: IvyListing) =>
  [
    listing.config,
    listing.price ? `₹${rupeeAmountFormat(listing.price)}` : null,
  ]
    .filter(Boolean)
    .join(" · ") ||
  listing.title ||
  `Listing ${listing.id}`;

// "Floor 13 · 1,828 sq ft · 3 bedrooms" - shown under the listing pills
const ivyListingDetails = (listing: IvyListing) =>
  [
    listing.floor == null
      ? null
      : listing.floor === 0
      ? "Ground floor"
      : `Floor ${listing.floor}`,
    listing.superBuiltUpArea
      ? `${Math.round(listing.superBuiltUpArea).toLocaleString("en-IN")} sq ft`
      : null,
    listing.bedrooms
      ? `${listing.bedrooms} bedroom${listing.bedrooms === 1 ? "" : "s"}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

// natural order, so "Bedroom 2" comes before "Bedroom 10"
const byCaption = <T extends { caption: string }>(a: T, b: T) =>
  (a.caption || "").localeCompare(b.caption || "", undefined, {
    numeric: true,
    sensitivity: "base",
  });

// A project's Ivy Homes listings, one at a time: each listing's label is a
// filter button on top (the first one active to start with), and the active
// listing's staging videos then photos show below, each sorted by caption.
// A photo opens on its own in antd's preview (zoom, rotate). Same grid and
// look as ProjectGalleryV2 (the brick360 report's gallery).
export default function IvyListingGallery({
  listings,
}: {
  listings: IvyListing[];
}) {
  const [selectedKey, setSelectedKey] = useState<string>();
  // the staging video open in the preview dialog
  const [previewVideo, setPreviewVideo] = useState<IvyListingVideo | null>(
    null
  );

  const sections = useMemo(
    () =>
      listings
        .map((listing) => ({
          key: String(listing.id),
          label: ivyListingLabel(listing),
          details: ivyListingDetails(listing),
          tags: listing.tags || [],
          url: listing.url,
          videos: [...(listing.videos || [])].sort(byCaption),
          images: [...(listing.images || [])].sort(byCaption),
        }))
        .filter((s) => s.videos.length || s.images.length),
    [listings]
  );

  // the picked listing, else the first (also when the picked one is gone)
  const active = sections.find((s) => s.key === selectedKey) || sections[0];
  const shown = active ? [active] : [];

  if (!sections.length) {
    return (
      <Typography.Text type="secondary">
        No photos or videos available for these listings yet.
      </Typography.Text>
    );
  }

  const filters = sections.map((s) => ({ key: s.key, label: s.label }));

  return (
    <Flex vertical gap={16}>
      {/* listing filters - same pills as ProjectGalleryV2's tag filters */}
      <Flex
        gap={8}
        style={{
          width: "100%",
          overflowX: "scroll",
          whiteSpace: "nowrap",
          scrollbarWidth: "none",
          marginTop: 16,
        }}
      >
        {filters.map((filter) => {
          const checked = filter.key === active?.key;
          return (
            <Tag.CheckableTag
              key={filter.key}
              checked={checked}
              onChange={(isChecked) => {
                if (isChecked) setSelectedKey(filter.key);
              }}
              style={{
                border: `2px solid ${
                  checked ? COLORS.primaryColor : COLORS.borderColor
                }`,
                marginRight: 0,
                padding: "4px 12px",
                borderRadius: 16,
                fontWeight: 500,
                fontSize: FONT_SIZE.HEADING_4,
                backgroundColor: checked ? COLORS.primaryColor : "white",
                color: checked ? "white" : COLORS.textColorMedium,
              }}
            >
              {filter.label}
            </Tag.CheckableTag>
          );
        })}
      </Flex>

      {/* the active listing's floor / area / bedrooms, then its tags */}
      {active && (active.details || active.tags.length) ? (
        <Flex vertical gap={8}>
          {active.details ? (
            <Typography.Text
              style={{
                fontSize: FONT_SIZE.HEADING_4,
                color: COLORS.textColorMedium,
              }}
            >
              {active.details}
            </Typography.Text>
          ) : null}
          {active.tags.length ? (
            <Flex gap={6} wrap>
              {active.tags.map((tag) => (
                <Tag key={tag} style={{ marginRight: 0, borderRadius: 12 }}>
                  {tag}
                </Tag>
              ))}
            </Flex>
          ) : null}
        </Flex>
      ) : null}

      <Flex vertical gap={32} style={{ paddingBottom: 80 }}>
        {shown.map((section) => (
          <Flex key={section.key} vertical>
            {/* no heading - the active filter pill above names the listing */}
            <div className="gallery-grid">
              {/* videos and photos share one tile shape (TILE_STYLE),
                    each filling its tile, captioned as a tag over it */}
              {section.videos.map((video) => (
                <VideoTile
                  key={`${section.key}-video-${video.url}`}
                  video={video}
                  onPreview={() => setPreviewVideo(video)}
                />
              ))}
              {section.images.map((image, index) => (
                <div
                  key={`${section.key}-image-${image.url}`}
                  className="gallery-item"
                  style={TILE_STYLE}
                >
                  <Image
                    src={image.url}
                    alt={image.caption || `${section.label} photo ${index + 1}`}
                    // on its own (no PreviewGroup), so the preview shows
                    // just this photo - antd's toolbar zooms and rotates it
                    preview={{
                      mask: (
                        <Flex align="center" gap={4}>
                          <EyeOutlined /> Preview
                        </Flex>
                      ),
                    }}
                    wrapperStyle={FILL_STYLE}
                    style={{ ...FILL_STYLE, position: "static" }}
                  />
                  <CaptionTag text={image.caption} />
                </div>
              ))}
            </div>
          </Flex>
        ))}
      </Flex>

      {/* a staging video on its own, larger - plays like the tiles do
          (muted, looping, no controls); no zoom/rotate toolbar, unlike a
          photo's preview */}
      <Modal
        open={!!previewVideo}
        onCancel={() => setPreviewVideo(null)}
        footer={null}
        title={previewVideo?.caption || null}
        width={900}
        centered
        destroyOnHidden
      >
        {previewVideo ? (
          <div
            style={{
              position: "relative",
              aspectRatio: "16 / 9",
              borderRadius: 8,
              overflow: "hidden",
              backgroundColor: "black",
            }}
          >
            <IvyVideo
              video={previewVideo}
              style={{ ...FILL_STYLE, objectFit: "contain" }}
            />
          </div>
        ) : null}
      </Modal>
    </Flex>
  );
}

// A staging video through the HLS relay - muted, looping, no controls. When
// it can't play, just its thumbnail.
const IvyVideo = ({
  video,
  style,
}: {
  video: IvyListingVideo;
  style: React.CSSProperties;
}) => (
  <HlsVideo
    src={video.url}
    hlsSrc={ivyHlsProxyUrl(video.url)}
    hlsHeaders={ivyHlsRequestHeaders}
    poster={video.thumbnail}
    autoPlay
    loop
    controls={false}
    style={style}
    fallback={
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={video.thumbnail || undefined}
        alt={video.caption}
        style={style}
      />
    }
  />
);

// A video's gallery tile - same "Preview" mask on hover as a photo's (antd
// Image's), and a click anywhere on it (or a tap) opens the video's dialog
const VideoTile = ({
  video,
  onPreview,
}: {
  video: IvyListingVideo;
  onPreview: () => void;
}) => {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="gallery-item"
      role="button"
      tabIndex={0}
      aria-label={`Preview ${video.caption || "video"}`}
      onClick={onPreview}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPreview();
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ ...TILE_STYLE, cursor: "pointer" }}
    >
      <IvyVideo video={video} style={FILL_STYLE} />
      <Flex
        align="center"
        justify="center"
        gap={4}
        style={{
          position: "absolute",
          inset: 0,
          // antd Image's mask
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          color: "white",
          opacity: hovered ? 1 : 0,
          transition: "opacity 0.3s",
          pointerEvents: "none",
        }}
      >
        <EyeOutlined /> Preview
      </Flex>
      <CaptionTag text={video.caption} />
    </div>
  );
};

// every tile the same shape - the grid's rows otherwise size to each
// photo's own height, and a video tile wouldn't match them
const TILE_STYLE: React.CSSProperties = {
  position: "relative",
  aspectRatio: "4 / 3",
  minHeight: 0,
  height: "auto",
  border: `1px solid ${COLORS.borderColorMedium}`,
};

// fills its tile edge to edge, cropping as needed
const FILL_STYLE: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  objectPosition: "center",
  display: "block",
};

// the caption as a tag over the tile's bottom-left corner - it lets clicks
// through, so a photo still opens its preview
const CaptionTag = ({ text }: { text?: string }) =>
  text ? (
    <span
      title={text}
      style={{
        position: "absolute",
        left: 8,
        bottom: 8,
        maxWidth: "calc(100% - 16px)",
        padding: "2px 8px",
        borderRadius: 8,
        backgroundColor: "rgba(0, 0, 0, 0.55)",
        color: "white",
        fontSize: FONT_SIZE.SUB_TEXT,
        fontWeight: 500,
        lineHeight: "18px",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        pointerEvents: "none",
      }}
    >
      {text}
    </span>
  ) : null;
