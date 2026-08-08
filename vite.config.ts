import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Assets are referenced relatively so the build works under any GitHub Pages
// path (https://<user>.github.io/<repo>/) without needing to hard-code the
// repository name here.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
