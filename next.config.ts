import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Indikator dev di kanan bawah supaya tidak menutupi sidebar panel admin dan tombol Keluar.
  devIndicators: { position: "bottom-right" },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
