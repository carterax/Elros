import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// base "./" so the build also works under a subpath
export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        directions: fileURLToPath(new URL("./directions.html", import.meta.url)),
      },
    },
  },
});
