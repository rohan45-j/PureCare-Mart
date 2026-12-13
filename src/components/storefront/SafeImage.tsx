"use client";

import React, { useEffect, useRef, useState } from "react";

interface SafeImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string | null;
  fallbackSrc?: string;
}

export function SafeImage({
  src,
  alt,
  fallbackSrc = "/images/product-placeholder.svg",
  className = "",
  ...rest
}: SafeImageProps) {
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const isFailed = !src || erroredSrc === src;
  const resolvedSrc = isFailed ? fallbackSrc : src;

  useEffect(() => {
    const img = imgRef.current;
    if (
      img &&
      img.complete &&
      img.naturalWidth === 0 &&
      src &&
      erroredSrc !== src
    ) {
      setErroredSrc(src);
    }
  }, [src, erroredSrc]);

  return (
    <span className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt ?? "Product image"}
        onError={() => {
          if (src && erroredSrc !== src) {
            setErroredSrc(src);
          }
        }}
        className={`block ${className}`}
        {...rest}
      />
    </span>
  );
}
