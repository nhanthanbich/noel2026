import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: true,
    // SPA fallback: /studio và /<9-số> đều phục vụ index.html để router client xử lý
    appType: "spa"
  }
});
