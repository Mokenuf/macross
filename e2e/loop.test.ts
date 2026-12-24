import type { APIRequestContext, Page } from '@playwright/test'

import { e2eClientId, rows } from './api'
import { editAmount, editRounds, pickExercise } from './builder'
import { EXERCISES, type E2EExercise } from './data'
import { TRAINER_URL } from './env'
import { expect, test } from './fixtures'
import { open } from './navigation'
import { chooseOption, fillNumber } from './ui'

const REST_SECONDS = 60
const PLANK_SECONDS = 30

test('el trainer arma una fase y el cliente la ejecuta', async ({ clientPage, trainerPage }) => {
  test.slow()

  const runId = Date.now().toString(36)
  const phaseName = `E2E Fase ${runId}`
  // Único por corrida: "la vez pasada" de la semana 2 tiene que ser la de esta corrida.
  const weight = 20 + (Date.now() % 150)

  await test.step('precondición: el cliente e2e sin fase activa', async () => {
    await deactivateActiveRoutines(trainerPage.request)
  })

  const nanoId = await test.step('el trainer crea la fase por wizard', async () => {
    await open(trainerPage, '/routines/add')
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()

    await trainerPage.getByLabel('Cliente').click()
    await chooseOption(trainerPage, 'Cliente E2E')
    await expect(trainerPage.getByRole('switch', { name: 'Activar esta rutina' })).toBeChecked()
    await trainerPage.getByLabel('Nombre de la fase').fill(phaseName)
    await trainerPage.getByRole('button', { name: '1', exact: true }).click()
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()

    await trainerPage.getByRole('button', { name: 'Agregar bloque' }).click()
    const superset = trainerPage.getByRole('group', { name: 'Bloque A' })
    await superset.getByRole('button', { name: 'Superserie' }).click()
    await pickExercise(superset.getByRole('combobox').nth(0), EXERCISES.bench)
    await pickExercise(superset.getByRole('combobox').nth(1), EXERCISES.row)
    await editRounds(superset, 'A', { Rondas: 2, 'Descanso (seg)': REST_SECONDS })
    await editAmount(superset, EXERCISES.bench, '10')
    await editAmount(superset, EXERCISES.row, '8')

    await trainerPage.getByRole('button', { name: 'Agregar bloque' }).click()
    const plank = trainerPage.getByRole('group', { name: 'Bloque B' })
    await pickExercise(plank.getByRole('combobox'), EXERCISES.plank)
    await editRounds(plank, 'B', { Series: 1, 'Descanso (seg)': REST_SECONDS })
    await editAmount(plank, EXERCISES.plank, String(PLANK_SECONDS))

    const created = trainerPage.waitForResponse(
      r => new URL(r.url()).pathname === '/api/routines' && r.request().method() === 'POST',
    )
    await trainerPage.getByRole('button', { name: 'Guardar' }).click()
    const response = await created
    expect(response.ok(), await response.text()).toBe(true)
    return ((await response.json()) as { nanoId: string }).nanoId
  })

  await test.step('el trainer la ve en el listado y en el detalle', async () => {
    await trainerPage.waitForURL(url => url.pathname === '/routines')
    await expect(trainerPage.getByRole('row', { name: new RegExp(phaseName) })).toBeVisible()

    await open(trainerPage, `/routines/${nanoId}`)
    await expect(trainerPage.getByRole('heading', { name: phaseName })).toBeVisible()
    await expect(trainerPage.getByRole('link', { name: EXERCISES.plank.nameEs })).toBeVisible()
  })

  // Antes de la primera carga: el timer del cliente sale de Date.now().
  await clientPage.clock.install()

  await test.step('el cliente ve la fase y empieza el día', async () => {
    await open(clientPage, '/plan')
    await expect(clientPage.getByRole('heading', { name: phaseName })).toBeVisible()
    await startDay(clientPage, 1)
  })

  await test.step('superserie, ronda 1: A₁ → B₁ → descanso', async () => {
    await expectExercise(clientPage, EXERCISES.bench)
    await fillNumber(clientPage.getByLabel('Peso'), weight)
    await logSet(clientPage, () => completeSet(clientPage))

    await expectExercise(clientPage, EXERCISES.row)
    await fillNumber(clientPage.getByLabel('Peso'), weight)
    await logSet(clientPage, () => completeSet(clientPage))

    await expect(clientPage.getByText('Descanso', { exact: true })).toBeVisible()
    // La ronda que sigue es del mismo bloque: no hay nada que preparar.
    await expect(clientPage.getByText(/^Prepará/)).toBeHidden()
    await clientPage.clock.runFor(REST_SECONDS * 1000)
  })

  await test.step('superserie, ronda 2: A₂ → B₂ → saltar el descanso', async () => {
    await expectExercise(clientPage, EXERCISES.bench)
    await expect(clientPage.getByText(/^Ronda 2 de 2/)).toBeVisible()
    // Semilla: la serie anterior de hoy.
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(weight))
    await logSet(clientPage, () => completeSet(clientPage))

    await expectExercise(clientPage, EXERCISES.row)
    await logSet(clientPage, () => completeSet(clientPage))

    await expect(clientPage.getByText('Descanso', { exact: true })).toBeVisible()
    await clientPage.getByRole('button', { name: 'Saltar' }).click()
  })

  await test.step('la plancha corre el timer de trabajo y registra al terminar', async () => {
    await expectExercise(clientPage, EXERCISES.plank)
    await clientPage.getByRole('button', { name: /^Empezar/ }).click()
    await expect(clientPage.getByText('Trabajo', { exact: true })).toBeVisible()
    await logSet(clientPage, () => clientPage.clock.runFor(PLANK_SECONDS * 1000))
  })

  // Regresión: la última serie de la semana mueve el cursor, y la sesión seguía en la semana 2.
  await test.step('cerrar la semana anuncia "Día completo" y vuelve al día', async () => {
    await expect(clientPage.getByText('Descanso', { exact: true })).toBeVisible()
    await expect(clientPage.getByText('Día completo')).toBeVisible()
    await clientPage.getByRole('button', { name: 'Saltar' }).click()

    await clientPage.waitForURL(url => /^\/plan\/[^/]+$/.test(url.pathname))
    await expect(clientPage.getByText('Día 1 · Sem 1')).toBeVisible()
    await expect(clientPage.getByText('Entrenamiento completado')).toBeVisible()
  })

  await test.step('al recargar, las series de la semana 1 vienen del server', async () => {
    await open(clientPage, '/plan')
    await clientPage.getByRole('button', { name: '1', exact: true }).click()
    await clientPage.getByRole('link', { name: /Día 1/ }).click()
    await expect(clientPage.getByText('Día 1 · Sem 1')).toBeVisible()
    await expect(clientPage.getByText('Entrenamiento completado')).toBeVisible()

    await clientPage.getByRole('link', { name: new RegExp(EXERCISES.bench.nameEs) }).click()
    await expectExercise(clientPage, EXERCISES.bench)
    await expect(clientPage.getByLabel('Ejercicio completado')).toBeVisible()
    await expect(
      clientPage.getByRole('button', { name: new RegExp(`^1\\s*${weight} kg$`) }),
    ).toBeVisible()
    await expect(
      clientPage.getByRole('button', { name: new RegExp(`^2\\s*${weight} kg$`) }),
    ).toBeVisible()
  })

  // Regresión: "la vez pasada" llegaba después del tipeo y pisaba el peso (UInputNumber no pasa lo
  // tipeado al modelo hasta Enter). Retener la respuesta fuerza ese orden en vez de esperar la carrera.
  await test.step('semana 2: "la vez pasada" no pisa el peso que se está tipeando', async () => {
    // Entero: en es-AR un decimal se tipea con coma.
    const typed = weight + 5
    const release = await holdResponses(clientPage, '/api/workout-logs/last')

    await open(clientPage, '/plan')
    await startDay(clientPage, 2)
    await expectExercise(clientPage, EXERCISES.bench)
    await clientPage.getByLabel('Peso').fill(String(typed))

    release()
    await expect(clientPage.getByText(/La vez pasada:/)).toContainText(`${weight} kg`)
    await clientPage.getByLabel('Peso').press('Enter')
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(typed))
    await logSet(clientPage, () => completeSet(clientPage))
  })

  await test.step('semana 2: sin tocar el peso, lo siembra "la vez pasada"', async () => {
    await expectExercise(clientPage, EXERCISES.row)
    await expect(clientPage.getByText(/La vez pasada:/)).toContainText(`${weight} kg`)
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(weight))
  })
})

async function holdResponses(page: Page, pathname: string) {
  const { promise: released, resolve } = Promise.withResolvers<void>()
  await page.route(
    url => url.pathname === pathname,
    async route => {
      await released
      await route.continue()
    },
  )
  return resolve
}

async function deactivateActiveRoutines(request: APIRequestContext) {
  const active = await rows<{ nanoId: string }>(request, '/api/routines', {
    clientId: await e2eClientId(request),
    status: 'active',
  })
  await Promise.all(
    active.map(async routine => {
      const response = await request.post(
        `${TRAINER_URL}/api/routines/${routine.nanoId}/deactivate`,
      )
      expect(response.ok(), await response.text()).toBe(true)
    }),
  )
}

// La fase tiene un solo día: cerrarlo es lo que pasa el cursor a la semana siguiente.
async function startDay(page: Page, week: number) {
  await page.getByRole('link', { name: /Día 1/ }).click()
  await page.waitForURL(url => /^\/plan\/[^/]+$/.test(url.pathname))
  await expect(page.getByText(`Día 1 · Sem ${week}`)).toBeVisible()
  await page.getByRole('link', { name: 'Empezar entrenamiento' }).click()
}

async function expectExercise(page: Page, exercise: E2EExercise) {
  await expect(page.getByRole('heading', { level: 1, name: exercise.nameEs })).toBeVisible()
}

function completeSet(page: Page) {
  return page.getByRole('button', { name: 'Completar serie' }).click()
}

// useLogSet es optimista: la UI muestra la serie antes de que exista en la base.
async function logSet(page: Page, action: () => Promise<unknown>) {
  const logged = page.waitForResponse(
    r => new URL(r.url()).pathname === '/api/workout-logs' && r.request().method() === 'POST',
  )
  await action()
  const response = await logged
  expect(response.ok(), await response.text()).toBe(true)
}
