import { useEffect, useState } from "react";
import { resolveLetterheadDisplayUrl } from "../lib/letterheadLogo";

export function LetterheadLogoImg({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    setSrc("");
    void resolveLetterheadDisplayUrl(url).then((next) => {
      if (!cancelled) setSrc(next);
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!src) return null;
  return <img src={src} alt={alt} />;
}
