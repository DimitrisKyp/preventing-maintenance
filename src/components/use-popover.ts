"use client";

import { useId, useLayoutEffect, useRef } from "react";

/**
 * `id` + `ref` for a native `popover` element; point a button's
 * `popoverTarget` at `id`. Next keeps visited pages hidden in the DOM instead
 * of unmounting them, so the popover is closed on cleanup or it would still be
 * open on return.
 */
export function usePopover() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const popover = ref.current;
    return () => {
      if (popover?.isConnected) popover.hidePopover();
    };
  }, []);
  return { id, ref };
}
