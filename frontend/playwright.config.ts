import { defineConfig, devices } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(frontend, '..')
const backendPort = 8011
const frontendPort = 5174
const backendUrl = `http://127.0.0.1:${backendPort}`
const baseURL = `http://127.0.0.1:${frontendPort}`
const python = process.env.HIRELENS_TEST_PYTHON || 'python'

mkdirSync(resolve(root, 'devdata'), { recursive: true })

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    acceptDownloads: true,
  },
  webServer: [
    {
      cwd: root,
      command: `"${python}" -m alembic upgrade head && "${python}" -m uvicorn hirelens.main:app --host 127.0.0.1 --port ${backendPort} --no-access-log`,
      url: `${backendUrl}/api/health`,
      env: {
        PYTHONPATH: [process.env.PYTHONPATH, resolve(root, 'backend')]
          .filter(Boolean)
          .join(delimiter),
        HIRELENS_DATABASE_URL: 'sqlite:///./devdata/e2e.db',
        HIRELENS_DEMO_ENABLED: 'true',
        HIRELENS_REQUESTS_PER_MINUTE: '1000',
      },
      timeout: 60_000,
    },
    {
      cwd: frontend,
      command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${frontendPort} --strictPort`,
      url: baseURL,
      env: { HIRELENS_API_PROXY: backendUrl },
      timeout: 60_000,
    },
  ],
})
