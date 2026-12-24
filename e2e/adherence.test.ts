import { createActiveRoutine, firstExerciseSchemes, getRoutine, logCompletedSet } from './api'
import { EXERCISES } from './data'
import { expect, test } from './fixtures'
import { open } from './navigation'

const CLIENT = 'Cliente E2E'

test('la ficha y Seguimiento muestran los días entrenados de la semana en curso', async ({
  clientPage,
  trainerPage,
}) => {
  const name = `E2E Adherencia ${Date.now().toString(36)}`
  const created = await createActiveRoutine(trainerPage.request, name, [[EXERCISES.bench]], '10')
  const routine = await getRoutine(trainerPage.request, created.nanoId)
  const [week1] = firstExerciseSchemes(routine)
  await logCompletedSet(clientPage.request, week1!.id, 40)

  await open(trainerPage, `/clients/${routine.client!.nanoId}`)
  const phase = trainerPage
    .getByRole('region', { name: 'Adherencia' })
    .getByRole('article')
    .filter({ hasText: name })
  await expect(phase).toContainText('1 día por semana')
  // Sin el número exacto: los otros tests registran con el mismo cliente y la semana cuenta sus días.
  await expect(phase.getByRole('listitem')).toHaveCount(1)
  await expect(phase.getByRole('listitem')).toContainText(/[1-7] de 1\s+· en curso/)

  await open(trainerPage, '/tracking')
  const row = trainerPage.getByRole('row').filter({ hasText: CLIENT })
  await expect(row).toContainText(name)
  // La última celda es la de acciones.
  await expect(row.getByRole('cell').nth(-2)).toHaveText(/^[1-7]\/1$/)

  // Filtrar desde una página que ya no existe vuelve a la primera.
  await open(trainerPage, '/tracking?page=2')
  await trainerPage.getByPlaceholder('Buscar').fill('nadie se llama así')
  await expect(trainerPage).not.toHaveURL(/page=/)
  await expect(trainerPage.getByRole('cell').first()).toBeVisible()
  await expect(row).toBeHidden()
  await trainerPage.getByPlaceholder('Buscar').fill('e2e')
  await row.getByRole('button', { name: 'Ver detalle' }).click()
  await expect(phase).toBeVisible()
})
