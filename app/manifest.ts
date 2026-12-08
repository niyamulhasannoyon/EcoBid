import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ReValue — Local Recyclables Marketplace",
    short_name: "ReValue",
    description:
      "Hyperlocal BDT/kg recyclable waste marketplace for households and verified collectors with local hubs and green rewards in Bangladesh.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F4EE",
    theme_color: "#14532D",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
