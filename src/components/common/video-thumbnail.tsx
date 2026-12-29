import { CSSProperties, useEffect, useRef, useState } from "react";
import { IMedia } from "@/types/Project";

const youtubeIdOf = (video?: IMedia["video"]) =>
  video?.youtubeUrl?.match(
    /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})/,
  )?.[1];

const vimeoIdOf = (video?: IMedia["video"]) =>
  video?.vimeoUrl?.match(/\/(\d+)/)?.[1];

// A player embed for the video, starting as soon as it loads. Undefined when
// it can't be played - some media entries only have a thumbnail, or nothing.
export const videoEmbedUrl = (video?: IMedia["video"]): string | undefined => {
  const youtubeId = youtubeIdOf(video);
  if (youtubeId) {
    return `https://www.youtube.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0`;
  }
  const vimeoId = vimeoIdOf(video);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}?autoplay=1`;
  if (video?.bunnyLibraryId && video.bunnyVideoId) {
    return `https://iframe.mediadelivery.net/embed/${video.bunnyLibraryId}/${video.bunnyVideoId}?autoplay=true&loop=false&muted=false&preload=true&responsive=true`;
  }
  return undefined;
};

export const isPlayableVideo = (item: IMedia): boolean =>
  item.type === "video" &&
  !!videoEmbedUrl(item.video) &&
  !item.video?.tags?.includes("na");

interface Thumbnail {
  url: string;
  /** a 16:9 picture in a 4:3 image, with black bars above and below */
  hasBars?: boolean;
}

const thumbnailsOf = (video?: IMedia["video"]): Thumbnail[] => {
  const youtubeId = youtubeIdOf(video);
  if (youtubeId) {
    const base = `https://img.youtube.com/vi/${youtubeId}`;
    return [
      // doesn't exist for every video
      { url: `${base}/maxresdefault.jpg` },
      { url: `${base}/hqdefault.jpg`, hasBars: true },
    ];
  }
  return video?.thumbnailUrl ? [{ url: video.thumbnailUrl }] : [];
};

// The bars are an eighth of the image each. At 4/3 of the box's height, the
// picture between them is as tall as the box and they fall outside it.
const BARS_CROPPED: CSSProperties = { top: "-16.67%", height: "133.34%" };

// YouTube answers a missing size with a 120px wide placeholder
const YOUTUBE_PLACEHOLDER_WIDTH = 120;

interface VideoThumbnailProps {
  video?: IMedia["video"];
  onClick: () => void;
  /** Load the thumbnail right away - for one that's in view at first. */
  eager?: boolean;
  style?: CSSProperties;
}

// A video's thumbnail with a play button in the middle. The thumbnail covers
// the whole box, cropped as needed - the caller's `style` sizes the box.
export const VideoThumbnail = ({
  video,
  onClick,
  eager,
  style,
}: VideoThumbnailProps) => {
  const thumbnails = thumbnailsOf(video);
  const [index, setIndex] = useState(0);
  const thumbnail = thumbnails[index];
  const showNext = () => setIndex((i) => i + 1);
  const isMissing = (img: HTMLImageElement) =>
    img.naturalWidth === 0 ||
    (index < thumbnails.length - 1 &&
      img.naturalWidth <= YOUTUBE_PLACEHOLDER_WIDTH);

  // on a server-rendered page the image can finish loading before React is
  // there to get its onLoad/onError
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && isMissing(img)) showNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      type="button"
      aria-label={`Play ${video?.caption || "project video"}`}
      onClick={(e) => {
        // the gallery strip has its own click
        e.stopPropagation();
        onClick();
      }}
      style={{
        position: "relative",
        display: "block",
        padding: 0,
        border: "none",
        overflow: "hidden",
        cursor: "pointer",
        backgroundColor: "#1f1f1f",
        ...style,
      }}
    >
      {thumbnail ? (
        <img
          key={thumbnail.url}
          ref={imgRef}
          src={thumbnail.url}
          alt=""
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          decoding="async"
          onError={showNext}
          onLoad={(e) => {
            if (isMissing(e.currentTarget)) showNext();
          }}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            maxWidth: "none",
            objectFit: "cover",
            objectPosition: "center",
            ...(thumbnail.hasBars ? BARS_CROPPED : {}),
          }}
        />
      ) : null}
      <span
        aria-hidden
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: 48,
          height: 48,
          borderRadius: "50%",
          backgroundColor: "rgba(0, 0, 0, 0.6)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="white">
          {/* its centre of mass, not its box, is in the middle */}
          <path d="M5.5 2.5v15l12-7.5z" />
        </svg>
      </span>
    </button>
  );
};
