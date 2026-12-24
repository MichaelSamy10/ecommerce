"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Photo } from "@/components/ui/Photo";
import { Icon } from "@/components/ui/Icon";

export type GalleryImage = { url: string; alt: string };

type Props = {
  images: GalleryImage[];
  /** photo to show; the parent moves it when the shopper picks a colour */
  index: number;
  onIndexChange: (index: number) => void;
};

/**
 * Photo gallery with zoom (S-05). Mobile: full-width photos that swipe, with a "1 / 3" counter.
 * Desktop: thumbnails beside a large photo. Either photo opens the zoom view.
 */
export function ProductGallery({ images, index, onIndexChange }: Props) {
  const t = useTranslations("productPage");
  const zoomRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  // While the row scrolls itself to a photo, scroll events on the way are not swipes.
  const scrollingTo = useRef<number | null>(null);
  const total = images.length;
  const current = images[index] ?? images[0];

  // Keep the swipe row on the chosen photo when the index changes from outside (colour pick).
  useEffect(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return; // hidden on desktop
    if (Math.round(Math.abs(track.scrollLeft) / track.clientWidth) !== index) {
      // Slides are full width; in right-to-left scrollLeft counts down from 0.
      const sign = getComputedStyle(track).direction === "rtl" ? -1 : 1;
      scrollingTo.current = index;
      track.scrollTo({ left: sign * index * track.clientWidth, behavior: "smooth" });
    }
  }, [index]);

  if (!current) return <div className="aspect-[4/5] bg-sand lg:rounded-[20px]" />;

  return (
    <>
      {/* Mobile: swipe */}
      <div className="relative lg:hidden">
        <div
          ref={trackRef}
          aria-label={t("photos")}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
            if (scrollingTo.current !== null) {
              if (i === scrollingTo.current) scrollingTo.current = null;
              return;
            }
            if (i !== index && i < total) onIndexChange(i);
          }}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, i) => (
            <button
              key={img.url + i}
              type="button"
              aria-label={`${t("zoom")}: ${t("photoN", { n: i + 1, total })}`}
              onClick={() => zoomRef.current?.showModal()}
              className="relative aspect-[4/5] w-full shrink-0 cursor-zoom-in snap-center border-0 bg-sand p-0"
            >
              <Photo src={img.url} alt={img.alt} fill sizes="100vw" priority={i === 0} className="object-cover" />
            </button>
          ))}
        </div>
        {total > 1 && (
          <span
            aria-hidden="true"
            className="absolute bottom-3.5 end-3.5 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold"
          >
            <span dir="ltr">{t("photoCounter", { n: index + 1, total })}</span>
          </span>
        )}
      </div>

      {/* Desktop: thumbnails and a large photo */}
      <div className="hidden gap-3 lg:flex">
        {total > 1 && (
          <div className="flex flex-none flex-col gap-3" role="group" aria-label={t("photos")}>
            {images.map((img, i) => (
              <button
                key={img.url + i}
                type="button"
                aria-label={t("photoN", { n: i + 1, total })}
                aria-pressed={i === index}
                onClick={() => onIndexChange(i)}
                className={`relative h-[100px] w-20 cursor-pointer overflow-hidden rounded-[10px] bg-sand p-0 ${
                  i === index ? "border-2 border-ink" : "border border-line hover:border-ink"
                }`}
              >
                <Photo src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          aria-label={t("zoom")}
          onClick={() => zoomRef.current?.showModal()}
          className="group relative aspect-[4/5] min-w-0 flex-1 cursor-zoom-in overflow-hidden rounded-[20px] border-0 bg-sand p-0"
        >
          <Photo src={current.url} alt={current.alt} fill sizes="(min-width: 1280px) 720px, 56vw" priority className="object-cover" />
          <span className="absolute bottom-4 end-4 flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
            <Icon name="zoom" size={20} />
          </span>
        </button>
      </div>

      <ZoomDialog ref={zoomRef} image={current} />
    </>
  );
}

/** Full-screen photo. Tap or click zooms in to that spot; tap again to zoom out. */
function ZoomDialog({ ref, image }: { ref: React.RefObject<HTMLDialogElement | null>; image: GalleryImage }) {
  const t = useTranslations("productPage");
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  return (
    <dialog
      ref={ref}
      aria-label={image.alt}
      onClose={() => setZoom(null)}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-surface p-0 backdrop:bg-ink/60"
    >
      <button
        type="button"
        aria-label={t("closeZoom")}
        onClick={() => ref.current?.close()}
        className="absolute end-3 top-3 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-surface text-ink shadow-sm hover:text-accent"
      >
        <Icon name="close" />
      </button>
      <div
        className={`relative h-full w-full overflow-hidden bg-sand ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
        onClick={(e) => {
          if (zoom) return setZoom(null);
          const box = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
        }}
        onMouseMove={(e) => {
          if (!zoom) return;
          const box = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
        }}
      >
        <Photo
          src={image.url}
          alt={image.alt}
          fill
          sizes="100vw"
          className="object-contain transition-transform duration-300 ease-out"
          style={zoom ? { transform: "scale(2.2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>
    </dialog>
  );
}
