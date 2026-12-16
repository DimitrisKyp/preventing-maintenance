"use client";

import { useEffect } from "react";
import { clearSnapshot } from "@/lib/offline/store";

/**
 * On the login page: everyone who logs out, or whose session was ended, lands
 * there, so it's the one place to remove saved customer data from the device.
 */
export function ClearOfflineData() {
  useEffect(() => {
    clearSnapshot().catch(() => {});
  }, []);
  return null;
}
