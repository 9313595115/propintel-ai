import type { MetadataRoute } from "next";

/** Lets people "Add to home screen" on phones with the right name, colours and icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PropIntel AI",
    short_name: "PropIntel",
    description: "Independent property valuation, price scenarios and investment analysis. Ahmedabad pilot.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F6F5F1",
    theme_color: "#0B1F33",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
