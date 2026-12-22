"use client";

import { useEffect, useRef } from "react";
import Image, { type StaticImageData } from "next/image";

/** A short silent recording of a project's story. Plays once when it comes into view, and again when its card is pointed at. */
export function Trailer({ src, poster }: { src: string; poster: StaticImageData }) {
  const ref = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const video = ref.current;
    const card = video?.closest("a");
    if (!video || !card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const tick = () => {
      if (bar.current && video.duration) bar.current.style.transform = `scaleX(${video.currentTime / video.duration})`;
      raf = video.paused ? 0 : requestAnimationFrame(tick);
    };
    const onPlay = () => {
      cancelAnimationFrame(raf);
      tick();
    };
    const start = () => void video.play().catch(() => {}); // the poster stays if playing is blocked
    const replay = () => video.ended && start();
    video.addEventListener("play", onPlay);
    card.addEventListener("pointerenter", replay);
    card.addEventListener("focus", replay);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? !video.ended && start() : video.pause()), { threshold: 0.4 });
    io.observe(video);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      video.pause();
      video.removeEventListener("play", onPlay);
      card.removeEventListener("pointerenter", replay);
      card.removeEventListener("focus", replay);
    };
  }, []);
  return (
    <span className="next-screen">
      <Image src={poster} alt="" fill sizes="(min-width: 900px) 60vw, 100vw" className="object-cover" />
      <video ref={ref} src={src} muted playsInline preload="none" tabIndex={-1} aria-hidden="true" className="absolute inset-0 size-full object-cover" />
      <span className="next-time">
        <span ref={bar} />
      </span>
    </span>
  );
}
