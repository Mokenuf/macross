import type { APIRequestContext, Locator, Page } from '@playwright/test'

import { rows } from './api'
import { EXERCISES, type E2EExercise } from './data'
import { ACCOUNTS, TRAINER_URL } from './env'
import { expect, test } from './fixtures'
import { open } from './navigation'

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

  await test.step('semana 2: "la vez pasada" muestra el peso de la semana 1', async () => {
    await open(clientPage, '/plan')
    await startDay(clientPage, 2)

    await expectExercise(clientPage, EXERCISES.bench)
    await expect(clientPage.getByText(/La vez pasada:/)).toContainText(`${weight} kg`)
    await expect(clientPage.getByLabel('Peso')).toHaveValue(String(weight))
  })
})

async function deactivateActiveRoutines(request: APIRequestContext) {
  const clients = await rows<{ id: string; email: string }>(request, '/api/clients')
  const client = clients.find(c => c.email === ACCOUNTS.client)
  expect(client, `falta ${ACCOUNTS.client} en el seed`).toBeTruthy()

  const active = await rows<{ nanoId: string }>(request, '/api/routines', {
    clientId: client!.id,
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

async function pickExercise(combobox: Locator, exercise: E2EExercise) {
  await combobox.click()
  await combobox.fill(exercise.nameEs)
  await chooseOption(combobox.page(), exercise.nameEs)
}

// Mientras el listbox se cierra, Reka deja el resto de la page inerte: lo que se tipee se pierde.
async function chooseOption(page: Page, name: string) {
  await page.getByRole('option', { name, exact: true }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
}

// Una sola celda por fila: la semana 1, y "Aplicar a las siguientes" llena el resto.
async function editRounds(block: Locator, letter: string, fields: Record<string, number>) {
  await block.getByRole('button', { name: `Bloque ${letter} · Sem 1` }).click()
  const popover = block.page().getByRole('dialog')
  for (const [label, value] of Object.entries(fields)) {
    // oxlint-disable-next-line no-await-in-loop -- los campos se llenan de a uno
    await fillNumber(popover.getByLabel(label), value)
  }
  await popover.getByRole('button', { name: 'Aplicar a las siguientes' }).click()
  await expect(popover).toBeHidden()
}

async function editAmount(block: Locator, exercise: E2EExercise, amount: string) {
  await block.getByRole('button', { name: `${exercise.nameEs} · Sem 1` }).click()
  const popover = block.page().getByRole('dialog')
  await popover.getByRole('textbox').fill(amount)
  await popover.getByRole('button', { name: 'Aplicar a las siguientes' }).click()
  await expect(popover).toBeHidden()
}

// El NumberField de Reka aplica el valor en blur o Enter, no al tipear.
async function fillNumber(input: Locator, value: number) {
  await input.fill(String(value))
  await input.press('Enter')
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
