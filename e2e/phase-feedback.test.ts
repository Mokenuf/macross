import { createActiveRoutine, firstExerciseSchemes, getRoutine, logCompletedSet } from './api'
import { EXERCISES } from './data'
import { CLIENT_URL } from './env'
import { expect, test } from './fixtures'
import { open } from './navigation'

test('el cliente comenta la fase al llegar a la última semana y el trainer lo lee', async ({
  clientPage,
  trainerPage,
}) => {
  const name = `E2E Comentario ${Date.now().toString(36)}`
  const comment = `Me costó el banco ${name}`
  const created = await createActiveRoutine(trainerPage.request, name, [[EXERCISES.bench]], '10')
  const routine = await getRoutine(trainerPage.request, created.nanoId)
  const weeks = firstExerciseSchemes(routine)
  const field = clientPage.getByLabel('¿Cómo te fue en esta fase?')

  await test.step('antes de la última semana no se pide', async () => {
    await open(clientPage, CLIENT_URL)
    await expect(clientPage.getByRole('link', { name: 'Ver mi planificación' })).toBeVisible()
    await expect(field).toBeHidden()
  })

  await test.step('en la última semana lo escribe, y sigue ahí al volver', async () => {
    for (const week of weeks.slice(0, 3)) {
      // oxlint-disable-next-line no-await-in-loop -- el cliente cierra las semanas en orden
      await logCompletedSet(clientPage.request, week.id, 40)
    }
    await open(clientPage, CLIENT_URL)
    await field.fill(comment)
    await clientPage.getByRole('button', { name: 'Guardar comentario' }).click()
    await expect(clientPage.getByText('Guardado.')).toBeVisible()

    await open(clientPage, CLIENT_URL)
    await expect(field).toHaveValue(comment)
  })

  await test.step('el trainer lo ve en la ficha y al armar la fase siguiente', async () => {
    await open(trainerPage, `/clients/${routine.client!.nanoId}`)
    await expect(
      trainerPage.getByRole('article').filter({ hasText: name }).getByText(comment),
    ).toBeVisible()

    await open(trainerPage, `/routines/add?from=${created.nanoId}`)
    await expect(trainerPage.getByText(comment)).toBeVisible()
  })

  await test.step('con otra fase activa ya no se puede escribir en la anterior', async () => {
    await createActiveRoutine(trainerPage.request, `${name} 2`, [[EXERCISES.bench]], '10')
    const response = await clientPage.request.put(`${CLIENT_URL}/api/plan/feedback`, {
      data: { routineId: routine.id, feedback: 'tarde' },
    })
    expect(response.status()).toBe(403)
  })
})
