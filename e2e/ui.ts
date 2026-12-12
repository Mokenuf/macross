import { expect, type Locator, type Page } from '@playwright/test'

// Mientras el listbox se cierra, Reka deja el resto de la page inerte: lo que se tipee se pierde.
export async function chooseOption(page: Page, name: string) {
  await page.getByRole('option', { name, exact: true }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
}

// El NumberField de Reka aplica el valor en blur o Enter, no al tipear.
export async function fillNumber(input: Locator, value: number) {
  await input.fill(String(value))
  await input.press('Enter')
}
