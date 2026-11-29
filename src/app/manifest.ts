import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hanyu Easy – Chinese for life & work",
    short_name: "Hanyu Easy",
    description: "HSK 1–9 vocabulary, flashcards, listening, speaking, writing, grammar and tests.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f1e8",
    theme_color: "#c4352b",
    // appear in the phone's share menu: shared text opens in /import, ready to pick words from
    share_target: { action: "/import", method: "GET", params: { title: "title", text: "text", url: "url" } },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
