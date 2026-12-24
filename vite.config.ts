import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
  build: {
    rollupOptions: {
      output: {
        // Split the heavy vendor libraries out of the app entry so the browser can download
        // and cache them in parallel and a content change in the museum code doesn't
        // invalidate the (rarely changing) Three.js chunk.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/three\//.test(id)) return "three";
          if (/node_modules\/(d3-|internmap|delaunator|robust-predicates)/.test(id)) return "maps";
          if (/node_modules\/(topojson-client|world-atlas|us-atlas)\//.test(id)) return "maps";
          return undefined;
        },
      },
    },
  },
});
