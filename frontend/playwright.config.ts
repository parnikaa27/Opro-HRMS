import { defineConfig } from '@playwright/test';

// Separate ports so every run gets a fresh backend, untouched by whatever you did in the dev servers.
// E2E_BACKEND=spring runs the same journeys against Spring on a throwaway database instead of the mock.
const IS_SPRING = process.env['E2E_BACKEND'] === 'spring';
const MOCK_PORT = 4310;
const SPRING_PORT = 8090;
const SPRING_WORKERS = 3;
const APP_PORT = IS_SPRING ? 4220 : 4210;
const APP_URL = `http://localhost:${APP_PORT}`;
const IS_CI = !!process.env['CI'];
// VISUAL=1 runs only the screenshot comparisons, on a mock whose clock is pinned so the pictures don't change with the date.
const IS_VISUAL = process.env['VISUAL'] === '1';
const VISUAL_NOW = '2026-11-12T10:30:00+05:00';
const VISUAL_SPEC = '**/visual.spec.ts';

const backend = IS_SPRING
  ? {
      command: `cd ../backend && ./mvnw -q spring-boot:test-run -Dspring-boot.run.profiles=dev -Dspring-boot.run.arguments=--server.port=${SPRING_PORT}`,
      url: `http://localhost:${SPRING_PORT}/api/session/users`,
      // Compiling, then starting PostgreSQL in Docker, takes a while.
      timeout: 240_000,
    }
  : { command: `${IS_VISUAL ? `MOCK_NOW=${VISUAL_NOW} ` : ''}MOCK_PORT=${MOCK_PORT} npm run mock`, url: `http://localhost:${MOCK_PORT}/api/session/users` };
const proxyTarget = IS_SPRING ? `SPRING_PORT=${SPRING_PORT}` : `USE_MOCK_BACKEND=true MOCK_PORT=${MOCK_PORT}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: IS_VISUAL ? VISUAL_SPEC : undefined,
  testIgnore: IS_VISUAL ? undefined : VISUAL_SPEC,
  // Fonts render a touch differently from one machine to the next. A real change moves far more than this.
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 } },
  fullyParallel: true,
  // Spring, the app build and every Chrome worker compete for the CPU. Fewer workers stop Chrome timing out on start.
  workers: IS_SPRING ? SPRING_WORKERS : undefined,
  forbidOnly: IS_CI,
  // CI machines have Playwright's own Chromium, not Chrome.
  use: { baseURL: APP_URL, channel: IS_CI ? undefined : 'chrome', trace: 'on-first-retry' },
  webServer: [backend, { command: `${proxyTarget} npm start -- --port ${APP_PORT}`, url: APP_URL }],
});
