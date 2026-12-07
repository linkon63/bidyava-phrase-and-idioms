import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bidyava: Phrases and Idioms",
    short_name: "Bidyava",
    description: "English idioms and Bangla বাগধারা with daily practice, exams and certificates.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#F2F2F7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
