import { defineConfig } from "vitest/config";

/**
 * What the site and the poller read from the environment, and the AWS SDK
 * and Vercel's OIDC with them. A Vercel build has the real ones set, so
 * they're cleared before the test workers start: the tests run the same
 * there as here, against MSW, and each stubs what it needs.
 */
const DEPLOYED =
  /^(NEXT_PUBLIC_|LIVE_|AWS_|METLINK_|METSERVICE_|OPENWATERS_|EVENTFINDA_|SPORTSDB_|UPSTASH_|KV_|VERCEL_OIDC)/;

for (const name of Object.keys(process.env)) {
  if (DEPLOYED.test(name)) delete process.env[name];
}

// Vitest sets it to "test" only if it isn't set, and a Vercel build sets
// "production": React's production build has no act(), which every React
// test needs.
Object.assign(process.env, { NODE_ENV: "test" });

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.{ts,tsx}"],
    setupFiles: ["test/setup.ts"],
    unstubEnvs: true,
    // Only to stop a test that hangs. Vercel's build machines vary: the same
    // suite has taken anything from 5 to 10 minutes there, against 1 or 2 here.
    testTimeout: 30_000,
    // What the API routes read, set to what the tests serve. Each test can
    // stub them otherwise.
    env: {
      // Served by test/fixtures/positions.ts.
      LIVE_POSITIONS_URL: "https://live.test/live/positions.json",
    },
  },
});
