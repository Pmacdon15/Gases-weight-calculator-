"use client";

import { useEffect } from "react";

// Registers the offline service worker in production builds only.
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Without the worker the page still works online.
    });
  }, []);
  return null;
}
