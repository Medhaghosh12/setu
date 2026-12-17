import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 50000,
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:4174",
    channel:
      process.env.BROWSER_CHANNEL ||
      (process.platform === "win32" ? "chrome" : undefined),
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
  globalSetup: "./tests/server.ts",
});
