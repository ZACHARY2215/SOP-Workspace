import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SOP Workspace",
    short_name: "SOPs",
    description:
      "Internal Standard Operating Procedures workspace with rich walkthroughs and role-based access control.",
    start_url: "/",
    display: "standalone",
    background_color: "#0D0E12",
    theme_color: "#0D0E12",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
