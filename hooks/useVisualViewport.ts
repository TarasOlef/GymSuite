"use client";

import { useEffect, useState } from "react";

export function useVisualViewport() {
  const [viewportHeight, setViewportHeight] = useState(
    typeof window !== "undefined" ? window.innerHeight : 0
  );
  const [offsetBottom, setOffsetBottom] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;

    const vv = window.visualViewport;

    const updateViewport = () => {
      setViewportHeight(vv.height);
      // How much the visual viewport is offset from the document bottom
      // This is crucial when the virtual keyboard pops up or Safari's bottom bar moves
      const bottom = window.innerHeight - vv.height - vv.offsetTop;
      setOffsetBottom(bottom > 0 ? bottom : 0);
    };

    vv.addEventListener("resize", updateViewport);
    vv.addEventListener("scroll", updateViewport);
    
    // Initial calculation
    updateViewport();

    return () => {
      vv.removeEventListener("resize", updateViewport);
      vv.removeEventListener("scroll", updateViewport);
    };
  }, []);

  return { viewportHeight, offsetBottom };
}
