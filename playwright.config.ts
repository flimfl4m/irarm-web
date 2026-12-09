import { defineConfig, devices } from '@playwright/test';
const gl = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
// One test at a time: they share a database. Run npm run preview first.
export default defineConfig({
  testDir: 'tests/e2e', workers: 1, timeout: 60_000, retries: 0, reporter: [['list']], outputDir: 'test-results',
  use: { baseURL: `http://127.0.0.1:${process.env.PORT || 4550}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 }, launchOptions: gl } },
    { name: 'phone', use: { ...devices['Pixel 7'], launchOptions: gl }, testIgnore: /admin/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@smoke/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grep: /@smoke/ },
  ],
});
