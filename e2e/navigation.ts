import type { Page } from '@playwright/test'

// Toda carga completa pasa por acá: tocar la page antes de hidratar pierde lo que se tipeó.
export async function open(page: Page, url: string) {
  await page.goto(url)
  await waitForHydration(page)
}

export async function waitForHydration(page: Page) {
  await page.locator('html[data-hydrated]').waitFor({ state: 'attached' })
}
