"use client";

import { useEffect, useRef, useState } from "react";
import type { ImageProps } from "next/image";
import { Photo } from "./Photo";

/**
 * A photo that is requested only when it is about to be seen. Browsers start native lazy images
 * more than 1,000px early, which on a 12-product page means all of them at once; this waits until
 * the photo is 200px from the screen. Without JavaScript the photo is still there. The parent must
 * be positioned, as for any `fill` photo.
 */
export function LazyPhoto(props: ImageProps & { src: string }) {
  const [near, setNear] = useState(false);
  const spot = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!spot.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "200px" },
    );
    observer.observe(spot.current);
    return () => observer.disconnect();
  }, []);

  if (near) return <Photo {...props} />;
  return (
    <>
      <span ref={spot} className="absolute inset-0" />
      <noscript>
        <Photo {...props} />
      </noscript>
    </>
  );
}
