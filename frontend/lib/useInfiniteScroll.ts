"use client";

import { useEffect, useRef } from "react";

// Calls onReachEnd when the returned element scrolls into view.
// Put the ref on an empty <div> after the last row of a list.
export function useInfiniteScroll(onReachEnd: () => void, isEnabled: boolean) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinelElement = sentinelRef.current;
    if (!sentinelElement || !isEnabled) return;

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onReachEnd();
      },
      { rootMargin: "400px" }, // start loading before the user reaches the bottom
    );

    intersectionObserver.observe(sentinelElement);
    return () => intersectionObserver.disconnect();
  }, [onReachEnd, isEnabled]);

  return sentinelRef;
}
