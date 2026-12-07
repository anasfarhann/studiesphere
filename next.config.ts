import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
        // `as: "*.css"` would turn CSS Modules into global CSS: leave *.module.css to Next's own CSS Modules support.
        condition: { not: { path: "*.module.css" } },
      },
    },
  },
};

export default nextConfig;
