import { expect, test } from './fixtures'
import { open } from './navigation'

test('el trainer ve el listado de fases', async ({ trainerPage }) => {
  await open(trainerPage, '/routines')
  await expect(trainerPage.getByRole('heading', { name: /^rutinas$/i })).toBeVisible()
})

test('el cliente e2e ve su planificación', async ({ clientPage }) => {
  await open(clientPage, '/plan')
  await expect(clientPage.getByText('Mi planificación')).toBeVisible()
})

// Playwright emula un device en modo claro, que es el caso que rompía.
test('las dos apps quedan en dark con el device en modo claro', async ({
  clientPage,
  trainerPage,
}) => {
  await open(trainerPage, '/routines')
  await expect(trainerPage.locator('html')).toHaveClass(/\bdark\b/)

  await open(clientPage, '/plan')
  await expect(clientPage.locator('html')).toHaveClass(/\bdark\b/)
})
