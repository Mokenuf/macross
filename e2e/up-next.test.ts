import type { Page } from '@playwright/test'

import { createActiveRoutine, getRoutine, logCompletedSet } from './api'
import { EXERCISES, type E2EExercise } from './data'
import { expect, test } from './fixtures'
import { open } from './navigation'

test('el descanso entre bloques lista lo que hay que preparar, con su peso', async ({
  clientPage,
  trainerPage,
}) => {
  const name = `E2E Preparar ${Date.now().toString(36)}`
  // Únicos por corrida: la vez pasada tiene que ser la semana 1 de esta fase.
  const base = 20 + (Date.now() % 50)
  const weights = { single: base + 200, row: base, repeated: base + 100 }

  await test.step('precondición: el cliente cerró la semana 1', async () => {
    // El press banca va en los dos bloques: cada aparición tiene su propio peso.
    const created = await createActiveRoutine(
      trainerPage.request,
      name,
      [[EXERCISES.bench], [EXERCISES.row, EXERCISES.bench, EXERCISES.plank]],
      '10',
    )
    const routine = await getRoutine(trainerPage.request, created.nanoId)
    const [single, row, repeated, plank] = routine
      .days![0]!.blocks.flatMap(block => block.exercises)
      .map(exercise => exercise.schemes.find(scheme => scheme.weekNumber === 1)!.id)

    await logCompletedSet(clientPage.request, single!, weights.single)
    await logCompletedSet(clientPage.request, row!, weights.row)
    await logCompletedSet(clientPage.request, repeated!, weights.repeated)
    await logCompletedSet(clientPage.request, plank!)
  })

  await test.step('semana 2: cierra el primer ejercicio', async () => {
    await open(clientPage, '/plan')
    await expect(clientPage.getByRole('heading', { name })).toBeVisible()
    await clientPage.getByRole('link', { name: /Día 1/ }).click()
    await expect(clientPage.getByText('Día 1 · Sem 2')).toBeVisible()
    await clientPage.getByRole('link', { name: 'Empezar entrenamiento' }).click()

    await expectExercise(clientPage, EXERCISES.bench)
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(weights.single))
    await clientPage.getByRole('button', { name: 'Completar serie' }).click()
  })

  await test.step('el descanso muestra los tres de la superserie', async () => {
    await expect(clientPage.getByText('Descanso', { exact: true })).toBeVisible()
    await expect(
      clientPage.getByText('Prepará · Superserie · 1 ronda', { exact: true }),
    ).toBeVisible()

    await expect(upNextRow(clientPage, EXERCISES.row)).toContainText(`${weights.row} kg`)
    await expect(upNextRow(clientPage, EXERCISES.bench)).toContainText(`${weights.repeated} kg`)
    await expect(upNextRow(clientPage, EXERCISES.plank)).toContainText('Sin peso')
    await expect(clientPage.getByRole('button', { name: 'Saltar' })).toBeInViewport()
  })

  await test.step('saltarlo lleva al primero, con el peso que anunció', async () => {
    await clientPage.getByRole('button', { name: 'Saltar' }).click()
    await expectExercise(clientPage, EXERCISES.row)
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(weights.row))
  })
})

function upNextRow(page: Page, exercise: E2EExercise) {
  return page.getByRole('listitem').filter({ hasText: exercise.nameEs })
}

async function expectExercise(page: Page, exercise: E2EExercise) {
  await expect(page.getByRole('heading', { level: 1, name: exercise.nameEs })).toBeVisible()
}
