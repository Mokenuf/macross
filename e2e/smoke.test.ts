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
