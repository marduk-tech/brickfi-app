import { Flex, Image, Tag, Typography } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import "../theme/gallery.css";
import { COLORS, FONT_SIZE } from "../theme/style-constants";
import { IMedia } from "../types/Project";
import DynamicReactIcon, { IconSetKey } from "./common/dynamic-react-icon";
import {
  isPlayableVideo,
  videoEmbedUrl,
  VideoThumbnail,
} from "./common/video-thumbnail";
import { ExclamationCircleOutlined } from "@ant-design/icons";

// fixed order for tags
const TAGS_ORDER = [
  "exterior",
  "layout",
  "amenities",
  "house",
  "floorplan",
  "construction",
];

const TAG_ICONS: Record<string, { iconName: string; iconSet: IconSetKey }> = {
  all: { iconName: "MdOutlineGridView", iconSet: "md" },
  Videos: { iconName: "MdOutlineSmartDisplay", iconSet: "md" },
  exterior: { iconName: "MdOutlineApartment", iconSet: "md" },
  layout: { iconName: "MdOutlineMap", iconSet: "md" },
  amenities: { iconName: "MdOutlinePool", iconSet: "md" },
  house: { iconName: "MdOutlineChair", iconSet: "md" },
  // same icon as the report's Floorplans tab
  floorplan: { iconName: "RiLayout2Fill", iconSet: "ri" },
  construction: { iconName: "MdOutlineConstruction", iconSet: "md" },
};
const DEFAULT_TAG_ICON = {
  iconName: "MdOutlinePhotoLibrary",
  iconSet: "md",
} as const;

const TAG_LABELS: Record<string, string> = {
  layout: "masterplan",
  construction: "Actual Site",
};
const tagLabel = (tag: string) => TAG_LABELS[tag] || tag;

// kept clear between the tag bar and the section scrolled to
const SECTION_GAP = 8;

// the closest ancestor that scrolls (the modal's body)
const scrollParentOf = (el: HTMLElement | null): HTMLElement | null => {
  let parent = el?.parentElement || null;
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) {
    parent = parent.parentElement;
  }
  return parent;
};

// Fills its gallery tile: the thumbnail, then the player once it's clicked
const GalleryVideo = ({ video }: { video: IMedia["video"] }) => {
  const [playing, setPlaying] = useState(false);
  return playing ? (
    <iframe
      src={videoEmbedUrl(video)}
      title={video?.caption || "Project video"}
      className="gallery-video-frame"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  ) : (
    <VideoThumbnail
      video={video}
      onClick={() => setPlaying(true)}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
};

export const ProjectGalleryV2 = ({
  media,
  selectedImageId,
  initialTag,
}: {
  media: IMedia[];
  selectedImageId: string | null;
  /** Tag to open scrolled to (e.g. "layout") - falls back to "all", the top,
   * when the media has no such tag. */
  initialTag?: string;
}) => {

  const groupedImages = useMemo(() => {
    // Filter videos first
    const videoMedia = media.filter(isPlayableVideo);
    const imageMedia = media
      .filter(
        (item) =>
          item.type === "image" &&
          item.image &&
          (!item.image.tags ||
            !item.image.tags.length ||
            !item.image.tags.find((t) => !TAGS_ORDER.includes(t))),
      )
      .sort((a: any, b: any) => {
        const seqA = TAGS_ORDER.indexOf(a.image.tags[0]);
        const seqB = TAGS_ORDER.indexOf(b.image.tags[0]);
        return seqA - seqB;
      });
    const allMedia = [...videoMedia, ...imageMedia];
    const result: Record<string, IMedia[]> = {};

    // "Videos" is the first group
    if (videoMedia.length > 0) {
      result["Videos"] = videoMedia;
    }

    allMedia.forEach((item) => {
      const tags = item.type === "image" ? item.image?.tags : item.video?.tags;
      if (tags && tags.length > 0) {
        if (!result[tags[0]]) {
          result[tags[0]] = [];
        }
        result[tags[0]].push(item);
      }
      // images without tags aren't in any section, so they aren't shown
    });

    // Sort videos first, then images
    Object.keys(result).forEach((tag) => {
      result[tag].sort((a, b) => {
        if (a.type === "video" && b.type === "image") return -1;
        if (a.type === "image" && b.type === "video") return 1;
        return 0;
      });
    });

    // move selected image to front in its sections
    if (selectedImageId) {
      Object.keys(result).forEach((tag) => {
        const selectedIndex = result[tag].findIndex(
          (img) => img._id === selectedImageId,
        );
        if (selectedIndex > -1) {
          const [selected] = result[tag].splice(selectedIndex, 1);
          result[tag].unshift(selected);
        }
      });
    }

    return result;
  }, [media, selectedImageId]);

  // the sections, in the tag bar's order
  const sections = useMemo(
    (): [string, IMedia[]][] =>
      ["Videos", ...TAGS_ORDER]
        .filter((tag) => groupedImages[tag])
        .map((tag) => [tag, groupedImages[tag]]),
    [groupedImages],
  );
  const allTags = ["all", ...sections.map(([tag]) => tag)];

  // --- tag bar: click to scroll, scroll to highlight ---
  const [selectedTag, setSelectedTag] = useState<string>(() =>
    initialTag && allTags.includes(initialTag) ? initialTag : "all",
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tagBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  // The tag being scrolled to - it stays highlighted, and in place as the
  // images above it load and push it down, until the user scrolls themselves
  const pinnedTag = useRef<string | null>(
    selectedTag === "all" ? null : selectedTag,
  );

  // Offsets rather than getBoundingClientRect, which the modal's opening zoom
  // scales. They're from the top of the gallery, so this relies on it being
  // the first thing in the element that scrolls.
  const scrollToTag = (tag: string, behavior: ScrollBehavior) => {
    const section = sectionRefs.current[tag];
    const barHeight = tagBarRef.current?.offsetHeight || 0;
    scrollParentOf(containerRef.current)?.scrollTo({
      top: section ? section.offsetTop - barHeight - SECTION_GAP : 0,
      behavior,
    });
  };

  const selectTag = (tag: string) => {
    pinnedTag.current = tag;
    setSelectedTag(tag);
    scrollToTag(tag, "smooth");
  };

  const sectionTags = sections.map(([tag]) => tag).join(",");
  useEffect(() => {
    const container = containerRef.current;
    const scroller = scrollParentOf(container);
    if (!container || !scroller) return;

    // the last section to have reached the bar, "all" above the first one
    const onScroll = () => {
      if (pinnedTag.current) return;
      const tags = sectionTags.split(",");
      const line =
        scroller.scrollTop +
        (tagBarRef.current?.offsetHeight || 0) +
        SECTION_GAP +
        2;
      let active = "all";
      tags.forEach((tag) => {
        const section = sectionRefs.current[tag];
        if (section && section.offsetTop <= line) active = tag;
      });
      // the last sections can be too short to ever reach it
      const atBottom =
        scroller.scrollTop > 0 &&
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      setSelectedTag(atBottom ? tags[tags.length - 1] : active);
    };
    const unpin = () => {
      pinnedTag.current = null;
    };
    const userScrollEvents = ["wheel", "touchmove", "pointerdown", "keydown"];

    // also runs once at the start, which scrolls to initialTag
    const observer = new ResizeObserver(() => {
      if (pinnedTag.current) scrollToTag(pinnedTag.current, "auto");
    });
    observer.observe(container);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    userScrollEvents.forEach((name) =>
      scroller.addEventListener(name, unpin, { passive: true }),
    );
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      userScrollEvents.forEach((name) =>
        scroller.removeEventListener(name, unpin),
      );
    };
  }, [sectionTags]);

  // keep the highlighted tag in the middle of the bar
  useEffect(() => {
    const bar = tagBarRef.current;
    const tab = bar?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!bar || !tab) return;
    bar.scrollTo({
      left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [selectedTag]);

  return (
    <Flex
      vertical
      gap={16}
      ref={containerRef}
      // the sections' offsetTop is measured from here
      style={{ position: "relative" }}
    >
      {/* Section nav - stays put while the media scrolls under it, like the
          report's section tabs (brick360-inline.tsx) */}
      <nav
        ref={tagBarRef}
        className="gallery-tag-bar"
        aria-label="Media sections"
      >
        {allTags.map((tag) => {
          const selected = selectedTag === tag;
          const { iconName, iconSet } = TAG_ICONS[tag] || DEFAULT_TAG_ICON;
          return (
            <button
              key={tag}
              type="button"
              className="gallery-tag"
              aria-current={selected ? "true" : undefined}
              onClick={() => selectTag(tag)}
            >
              {/* sized here, so the bar doesn't jump as icons load */}
              <span
                className="gallery-tag-icon"
                style={{
                  backgroundColor: selected
                    ? COLORS.primaryColor
                    : "transparent",
                }}
              >
                <DynamicReactIcon
                  iconName={iconName}
                  iconSet={iconSet}
                  size={22}
                  color={selected ? "white" : COLORS.textColorDark}
                />
              </span>
              <span
                style={{
                  fontSize: FONT_SIZE.PARA,
                  fontWeight: selected ? 700 : 400,
                  color: selected
                    ? COLORS.primaryColor
                    : COLORS.textColorMedium,
                }}
              >
                {tagLabel(tag)}
              </span>
            </button>
          );
        })}
      </nav>

      {sections.length > 0 ? (
        <Image.PreviewGroup preview={true}>
          <Flex vertical gap={32} style={{ paddingBottom: 80 }}>
            {sections.map(([tag, images]) => (
              <Flex
                key={tag}
                vertical
                ref={(el) => {
                  sectionRefs.current[tag] = el;
                }}
              >
                <Typography.Text
                  style={{
                    margin: 0,
                    fontSize: FONT_SIZE.HEADING_2,
                    textTransform: "capitalize",
                    fontWeight: 500,
                    marginBottom: 8
                  }}
                >
                  {tagLabel(tag)}
                </Typography.Text>
                {tag == "construction" ? <Flex
                    style={{
                      width: "100",
                      display: "inline",
                      marginTop: 16,
                      marginBottom: 16
                    }}
                  >
                    <Tag
                      style={{
                        lineHeight: "120%",
                        padding: "4px 8px",
                        borderRadius: 8,
                        color: COLORS.textColorDark,
                        fontSize: FONT_SIZE.PARA,
                        width: "100",
                        textWrap: "initial",
                      }}
                      icon={<ExclamationCircleOutlined />}
                      color="warning"
                    >
                     Please note that current site conditions may vary from the pictures shown below.
                    </Tag>
                  </Flex>: null} 

                <div className="gallery-grid">
                  {images.map((item, index) => {
                    const isFirstInSection = index === 0;
                    return (
                      <div
                        key={`${tag}-${item._id}`}
                        className={`gallery-item ${
                          isFirstInSection ? "gallery-item-large" : ""
                        } ${item.type === "video" ? "gallery-item-video" : ""}`}
                      >
                        {item.type === "video" ? (
                          <GalleryVideo video={item.video} />
                        ) : (
                          <Image
                            src={item.image!.url}
                            alt={
                              `${tag}-${item.image!.caption}` ||
                              `${tag} image ${index + 1}`
                            }
                            preview={{
                              mask: null,
                            }}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              objectPosition: "center",
                              border: "1px solid",
                              borderColor: COLORS.borderColorMedium,
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </Flex>
            ))}
          </Flex>
        </Image.PreviewGroup>
      ) : (
        <Typography.Text>
          No media available.
        </Typography.Text>
      )}
    </Flex>
  );
};
