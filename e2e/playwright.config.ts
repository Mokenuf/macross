import { defineConfig } from '@playwright/test'

import { CLIENT_PORT, CLIENT_URL, TRAINER_PORT, TRAINER_URL } from './env'

const isCI = Boolean(process.env.CI)

// Corre contra el `.output` (`pnpm build` antes): las SUPABASE_* quedan bakeadas en el build,
// así que acá solo van el puerto y las URLs que valida T3 Env.
const appEnv = { NUXT_TRAINER_APP_URL: TRAINER_URL, NUXT_CLIENT_APP_URL: CLIENT_URL }

export default defineConfig({
  testDir: '.',
  // Los tests comparten el cliente e2e, y la base deja una sola fase activa por cliente.
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    browserName: 'chromium',
    // Fijo: el idioma se detecta del browser, y los selectores van por nombre accesible.
    locale: 'es-AR',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'e2e', testMatch: /.*\.test\.ts/, dependencies: ['setup'] },
  ],
  webServer: [
    {
      command: 'node ../apps/trainer/.output/server/index.mjs',
      env: { ...appEnv, PORT: String(TRAINER_PORT) },
      url: `${TRAINER_URL}/auth/login`,
      reuseExistingServer: false,
    },
    {
      command: 'node ../apps/client/.output/server/index.mjs',
      env: { ...appEnv, PORT: String(CLIENT_PORT) },
      url: `${CLIENT_URL}/auth/login`,
      reuseExistingServer: false,
    },
  ],
})
