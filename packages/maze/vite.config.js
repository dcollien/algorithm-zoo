import { defineConfig } from "vite";

export default defineConfig({
  base: "/algorithm-zoo/maze/",
  css: {
    // Foundation 6.3's CSS has old Internet Explorer media query hacks; drop them
    lightningcss: { errorRecovery: true },
  },
});
