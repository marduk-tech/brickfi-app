"use client";

import { CSSProperties, useEffect, useRef, useState } from "react";

interface HlsVideoProps {
  /** HLS master playlist, played natively where the browser can */
  src: string;
  /**
   * Same playlist for hls.js - e.g. through a CORS-enabled relay when the
   * original host sends no CORS headers (native playback doesn't need them,
   * hls.js does). Defaults to src.
   */
  hlsSrc?: string;
  /** headers hls.js adds to each playlist/segment request (e.g. an api key) */
  hlsHeaders?: Record<string, string>;
  poster?: string | null;
  className?: string;
  style?: CSSProperties;
  /** shown in place of the player when it can't play (no HLS support, or a load error) */
  fallback?: React.ReactNode;
  /**
   * Plays muted by itself while at least half of it is on screen, and pauses
   * when scrolled away - so a page of these doesn't stream them all at once.
   */
  autoPlay?: boolean;
  loop?: boolean;
  /** the browser's player controls - default true */
  controls?: boolean;
}

// An HLS (.m3u8) video, through hls.js wherever the browser supports it
// (Media Source Extensions) - loaded only when needed so it stays out of the
// main bundle - else the browser's own HLS playback (older iOS Safari).
// hls.js goes first, not native, because a browser saying it can play HLS
// isn't enough: Chrome 159 answers canPlayType "maybe" yet fails Ivy's
// streams natively (MEDIA_ERR_SRC_NOT_SUPPORTED).
export default function HlsVideo({
  src,
  hlsSrc,
  hlsHeaders,
  poster,
  className,
  style,
  fallback,
  autoPlay = false,
  loop = false,
  controls = true,
}: HlsVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  // stable across renders, so a new headers object doesn't reload the video
  const headersKey = JSON.stringify(hlsHeaders || {});

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);

    let destroyed = false;
    let hls: { destroy: () => void } | null = null;
    let removePlayListener: (() => void) | null = null;

    // the browser's own HLS playback - a failure shows the fallback
    const playNatively = () => {
      if (!video.canPlayType("application/vnd.apple.mpegurl")) {
        setFailed(true);
        return;
      }
      const onError = () => setFailed(true);
      video.addEventListener("error", onError, { once: true });
      removePlayListener = () => video.removeEventListener("error", onError);
      video.src = src;
    };

    import("hls.js")
      .then(({ default: Hls }) => {
        if (destroyed) return;
        if (!Hls.isSupported()) {
          playNatively();
          return;
        }
        const headers: Record<string, string> = JSON.parse(headersKey);
        const instance = new Hls({
          // hls.js would otherwise start buffering segments right away,
          // ignoring preload="none" - wait for play (below) instead, so a
          // gallery of videos doesn't stream them all at once
          autoStartLoad: false,
          xhrSetup: (xhr) => {
            Object.entries(headers).forEach(([name, value]) =>
              xhr.setRequestHeader(name, value),
            );
          },
        });
        instance.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            instance.destroy();
            setFailed(true);
          }
        });
        instance.loadSource(hlsSrc || src);
        instance.attachMedia(video);
        hls = instance;
        // start loading on the first play
        const startOnPlay = () => instance.startLoad();
        video.addEventListener("play", startOnPlay, { once: true });
        removePlayListener = () =>
          video.removeEventListener("play", startOnPlay);
      })
      // hls.js couldn't load (e.g. offline chunk) - try natively
      .catch(() => {
        if (!destroyed) playNatively();
      });

    return () => {
      destroyed = true;
      removePlayListener?.();
      hls?.destroy();
    };
  }, [src, hlsSrc, headersKey]);

  // autoPlay: play while visible, pause when not (play() starts hls.js
  // loading through the "play" listener above)
  useEffect(() => {
    const video = videoRef.current;
    if (!autoPlay || failed || !video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // muted autoplay is allowed everywhere; a rejection just leaves
          // the poster showing
          video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [autoPlay, failed, src]);

  if (failed && fallback) return <>{fallback}</>;

  return (
    <video
      ref={videoRef}
      poster={poster || undefined}
      controls={controls}
      loop={loop}
      // browsers only autoplay muted video
      muted={autoPlay}
      playsInline
      // nothing downloads until it plays
      preload="none"
      className={className}
      style={style}
    />
  );
}
