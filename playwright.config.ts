import { defineConfig, devices } from "@playwright/test";

// Smoke tests against the production build, served as GitHub Pages serves it
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // The planners are CPU-heavy; too many at once slows every test down
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://localhost:4173/algorithm-zoo/",
    viewport: { width: 1300, height: 950 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // --bypass-lock: Vite allows one preview per project by default
    command: "npm run preview -- --port 4173 --strictPort --bypass-lock",
    url: "http://localhost:4173/algorithm-zoo/",
    reuseExistingServer: !process.env.CI,
  },
});
