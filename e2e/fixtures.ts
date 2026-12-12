import {
  test as base,
  devices,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test'

import { AUTH_STATE, CLIENT_URL, TRAINER_URL } from './env'

// El viewport del device, no su browser: el descriptor de iPhone trae WebKit, que no es el Safari de iOS.
const { deviceScaleFactor, hasTouch, isMobile, userAgent, viewport } = devices['iPhone 13']

type Fixtures = {
  clientPage: Page
  trainerPage: Page
}

// Una page por app con su sesión: un spec del loop pide las dos y cruza apps.
export const test = base.extend<Fixtures>({
  clientPage: async ({ browser, locale }, use) => {
    await withPage(
      browser,
      {
        baseURL: CLIENT_URL,
        deviceScaleFactor,
        hasTouch,
        isMobile,
        locale,
        storageState: AUTH_STATE.client,
        userAgent,
        viewport,
      },
      use,
    )
  },
  trainerPage: async ({ browser, locale }, use) => {
    await withPage(browser, { baseURL: TRAINER_URL, locale, storageState: AUTH_STATE.trainer }, use)
  },
})

export { expect } from '@playwright/test'

async function withPage(
  browser: Browser,
  options: BrowserContextOptions,
  use: (page: Page) => Promise<void>,
) {
  const context = await browser.newContext(options)
  // Los iframes de video pegan a la red y no son parte del loop.
  await context.route(VIDEO_HOSTS, route => route.abort())
  await use(await context.newPage())
  await context.close()
}

const VIDEO_HOSTS = /(youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com)/
