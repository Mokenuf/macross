import type { Page } from '@playwright/test'

import { createActiveRoutine, firstExerciseSchemes, getRoutine, logCompletedSet } from './api'
import { EXERCISES } from './data'
import { TRAINER_URL } from './env'
import { expect, test } from './fixtures'
import { open } from './navigation'

const CLIENT = 'Cliente E2E'

test('el dashboard sigue la fase del cliente hasta que hay que renovarla', async ({
  clientPage,
  trainerPage,
}) => {
  const name = `E2E Dashboard ${Date.now().toString(36)}`
  const created = await createActiveRoutine(trainerPage.request, name, [[EXERCISES.bench]], '10')
  const weeks = firstExerciseSchemes(await getRoutine(trainerPage.request, created.nanoId))

  await test.step('en curso no aparece', async () => {
    await open(trainerPage, '/')
    await expect(trainerPage.getByText('Clientes activos')).toBeVisible()
    await expect(renewalRow(trainerPage)).toBeHidden()
  })

  await test.step('al llegar a la última semana está por vencer', async () => {
    for (const week of weeks.slice(0, 3)) {
      // oxlint-disable-next-line no-await-in-loop -- el cliente cierra las semanas en orden
      await logCompletedSet(clientPage.request, week.id, 40)
    }
    await open(trainerPage, '/')
    await expect(renewalRow(trainerPage)).toContainText(`${name} · Semana 4 de 4`)
    await expect(renewalRow(trainerPage)).toContainText('Por vencer')
  })

  await test.step('cerrada la última, está terminada y "Renovar" la copia', async () => {
    await logCompletedSet(clientPage.request, weeks[3]!.id, 40)
    await open(trainerPage, '/')
    await expect(renewalRow(trainerPage)).toContainText('Terminada')

    await chooseAction(trainerPage, 'Renovar')
    await expect(trainerPage.getByLabel('Nombre')).toHaveValue(`${name} (copia)`)
  })

  await test.step('sin fase activa, "Crear fase" abre el wizard con el cliente elegido', async () => {
    const response = await trainerPage.request.post(
      `${TRAINER_URL}/api/routines/${created.nanoId}/deactivate`,
    )
    expect(response.ok(), await response.text()).toBe(true)

    await open(trainerPage, '/')
    await expect(renewalRow(trainerPage)).toContainText('Sin fase')
    await chooseAction(trainerPage, 'Crear fase')
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()
    await expect(trainerPage.getByRole('button', { name: 'Cliente', exact: true })).toContainText(
      CLIENT,
    )
  })
})

async function chooseAction(page: Page, name: string) {
  await renewalRow(page).getByRole('button').click()
  await page.getByRole('menuitem', { name }).click()
}

function renewalRow(page: Page) {
  return page.getByRole('listitem').filter({ hasText: CLIENT })
}
