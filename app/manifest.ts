import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gas Load Calculator",
    short_name: "Gas Load",
    description: "Track cylinders by gas against your truck's payload.",
    start_url: "/",
    display: "standalone",
    background_color: "#F2F2F2",
    theme_color: "#0033A0",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
