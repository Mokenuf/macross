import type { Locator, Page, Response } from '@playwright/test'

import { createActiveRoutine, firstExerciseSchemes, getRoutine, logCompletedSet } from './api'
import { editAmount, editRounds, pickExercise } from './builder'
import { EXERCISES } from './data'
import { expect, test } from './fixtures'
import { open } from './navigation'
import { chooseOption } from './ui'

// Cada test arma su precondición por API: el wizard de create y el registro por UI ya los recorre
// el loop. Crear con `activate: true` deja siempre una activa, así el confirm de reemplazo es fijo.

test('editar una fase en curso preserva lo entrenado', async ({ clientPage, trainerPage }) => {
  const name = `E2E En curso ${runId()}`

  const routine = await test.step('precondición: el cliente cerró la semana 1', async () => {
    const created = await createActiveRoutine(trainerPage.request, name, [[EXERCISES.bench]], '10')
    const [week1] = firstExerciseSchemes(await getRoutine(trainerPage.request, created.nanoId))
    await logCompletedSet(clientPage.request, week1!.id, 40)
    return created
  })

  await test.step('las celdas entrenadas aparecen bloqueadas', async () => {
    await open(trainerPage, `/routines/${routine.nanoId}/edit`)
    await expect(trainerPage.getByText('Esta fase ya está en curso')).toBeVisible()
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()

    const block = trainerPage.getByRole('group', { name: 'Bloque A' })
    await expect(cell(block, `${EXERCISES.bench.nameEs} · Sem 1`)).toBeDisabled()
    await expect(cell(block, 'Bloque A · Sem 1')).toBeDisabled()
    await expect(cell(block, `${EXERCISES.bench.nameEs} · Sem 2`)).toBeEnabled()
  })

  await test.step('agrega un ejercicio desde la semana en curso y guarda', async () => {
    await trainerPage.getByRole('button', { name: 'Agregar bloque' }).click()
    const plank = trainerPage.getByRole('group', { name: 'Bloque B' })
    await pickExercise(plank.getByRole('combobox'), EXERCISES.plank)
    await expect(cell(plank, `${EXERCISES.plank.nameEs} · Sem 1`)).toBeDisabled()
    await editRounds(plank, 'B', { Series: 1, 'Descanso (seg)': 60 }, 2)
    await editAmount(plank, EXERCISES.plank, '30', 2)

    await save(trainerPage, 'PATCH', `/api/routines/${routine.nanoId}`)
    await trainerPage.waitForURL(url => url.pathname === '/routines')
  })

  await test.step('el cliente ve el ejercicio nuevo desde la semana 2', async () => {
    await open(clientPage, '/plan')
    await expect(clientPage.getByRole('heading', { name })).toBeVisible()
    await openDay(clientPage, 2)
    await expect(exerciseLink(clientPage, EXERCISES.bench.nameEs)).toBeVisible()
    await expect(exerciseLink(clientPage, EXERCISES.plank.nameEs)).toBeVisible()
  })

  await test.step('y la semana 1 sigue como la dejó', async () => {
    await open(clientPage, '/plan')
    await clientPage.getByRole('button', { name: '1', exact: true }).click()
    await openDay(clientPage, 1)
    await expect(clientPage.getByText('Entrenamiento completado')).toBeVisible()
    await expect(exerciseLink(clientPage, EXERCISES.bench.nameEs)).toBeVisible()
    await expect(exerciseLink(clientPage, EXERCISES.plank.nameEs)).toBeHidden()
  })
})

test('copiar una fase en curso crea una fase nueva sin progreso', async ({
  clientPage,
  trainerPage,
}) => {
  const name = `E2E Fuente ${runId()}`
  const copyName = `${name} (copia)`

  const source = await test.step('precondición: la fuente tiene series registradas', async () => {
    const created = await createActiveRoutine(trainerPage.request, name, [[EXERCISES.bench]], '10')
    const [week1] = firstExerciseSchemes(await getRoutine(trainerPage.request, created.nanoId))
    await logCompletedSet(clientPage.request, week1!.id, 40)
    return created
  })

  await test.step('"Duplicar" siembra el wizard con la fuente', async () => {
    await open(trainerPage, `/routines/${source.nanoId}`)
    await trainerPage.getByRole('link', { name: 'Duplicar' }).click()
    await trainerPage.waitForURL(url => url.pathname === '/routines/add')

    await expect(trainerPage.getByLabel('Nombre de la fase')).toHaveValue(copyName)
    await expect(trainerPage.getByRole('switch', { name: 'Activar esta rutina' })).toBeChecked()
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()
  })

  await test.step('la copia nace sin candados', async () => {
    await expect(trainerPage.getByText('Esta fase ya está en curso')).toBeHidden()
    const block = trainerPage.getByRole('group', { name: 'Bloque A' })
    await expect(cell(block, `${EXERCISES.bench.nameEs} · Sem 1`)).toBeEnabled()
    await expect(cell(block, 'Bloque A · Sem 1')).toBeEnabled()
  })

  await test.step('guardar pide confirmar el reemplazo de la activa', async () => {
    await trainerPage.getByRole('button', { name: 'Guardar' }).click()
    const confirm = replaceDialog(trainerPage)
    await expect(confirm).toContainText(name)
    await save(trainerPage, 'POST', '/api/routines', () =>
      confirm.getByRole('button', { name: 'Reemplazar' }).click(),
    )
    await trainerPage.waitForURL(url => url.pathname === '/routines')
    expect((await getRoutine(trainerPage.request, source.nanoId)).active).toBe(false)
  })

  await test.step('el cliente ve la copia, sin logs', async () => {
    await open(clientPage, '/plan')
    await expect(clientPage.getByRole('heading', { name: copyName })).toBeVisible()
    await openDay(clientPage, 1)
    await expect(clientPage.getByRole('link', { name: 'Empezar entrenamiento' })).toBeVisible()
    await expect(clientPage.getByText('Entrenamiento completado')).toBeHidden()
  })
})

test('una fase creada desde plantilla no toca la plantilla', async ({ trainerPage }) => {
  const id = runId()
  const sourceName = `E2E Base ${id}`
  const templateName = `E2E Plantilla ${id}`
  const phaseName = `E2E Desde plantilla ${id}`

  const source = await test.step('precondición: una fase activa para el cliente e2e', () =>
    createActiveRoutine(trainerPage.request, sourceName, [[EXERCISES.bench]], '10'))

  const templateId = await test.step('guardar la fase como plantilla', async () => {
    await open(trainerPage, `/routines/${source.nanoId}`)
    await trainerPage.getByRole('link', { name: 'Guardar como plantilla' }).click()
    await trainerPage.waitForURL(url => url.pathname === '/templates/add')

    await trainerPage.getByLabel('Nombre de la plantilla').fill(templateName)
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()
    const response = await save(trainerPage, 'POST', '/api/routines', () =>
      trainerPage.getByRole('button', { name: 'Guardar' }).click(),
    )
    await trainerPage.waitForURL(url => url.pathname === '/templates')
    await expect(trainerPage.getByRole('row', { name: new RegExp(templateName) })).toBeVisible()
    return ((await response.json()) as { nanoId: string }).nanoId
  })

  const phaseId = await test.step('crear una fase desde la plantilla', async () => {
    await open(trainerPage, `/templates/${templateId}`)
    await trainerPage.getByRole('link', { name: 'Crear fase' }).click()
    await trainerPage.waitForURL(url => url.pathname === '/routines/add')

    // El nombre de la plantilla, sin "(copia)", y sin cliente.
    await expect(trainerPage.getByLabel('Nombre de la fase')).toHaveValue(templateName)
    await trainerPage.getByLabel('Cliente').click()
    await chooseOption(trainerPage, 'Cliente E2E')
    await trainerPage.getByLabel('Nombre de la fase').fill(phaseName)
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()

    await trainerPage.getByRole('button', { name: 'Guardar' }).click()
    const response = await save(trainerPage, 'POST', '/api/routines', () =>
      replaceDialog(trainerPage).getByRole('button', { name: 'Reemplazar' }).click(),
    )
    await trainerPage.waitForURL(url => url.pathname === '/routines')
    return ((await response.json()) as { nanoId: string }).nanoId
  })

  await test.step('editar la fase no toca la plantilla', async () => {
    await open(trainerPage, `/routines/${phaseId}/edit`)
    await trainerPage.getByRole('button', { name: 'Siguiente' }).click()
    const block = trainerPage.getByRole('group', { name: 'Bloque A' })
    await editAmount(block, EXERCISES.bench, '15')
    await save(trainerPage, 'PATCH', `/api/routines/${phaseId}`)

    const phase = firstExerciseSchemes(await getRoutine(trainerPage.request, phaseId))
    const template = firstExerciseSchemes(await getRoutine(trainerPage.request, templateId))
    expect(phase.map(s => s.reps)).toEqual(['15', '15', '15', '15'])
    expect(template.map(s => s.reps)).toEqual(['10', '10', '10', '10'])
  })
})

function runId() {
  return Date.now().toString(36)
}

function cell(block: Locator, name: string) {
  return block.getByRole('button', { name, exact: true })
}

function replaceDialog(page: Page) {
  return page.getByRole('dialog').filter({ hasText: '¿Reemplazar la rutina activa?' })
}

function exerciseLink(page: Page, name: string) {
  return page.getByRole('link', { name: new RegExp(name) })
}

async function openDay(page: Page, week: number) {
  await page.getByRole('link', { name: /Día 1/ }).click()
  await page.waitForURL(url => /^\/plan\/[^/]+$/.test(url.pathname))
  await expect(page.getByText(`Día 1 · Sem ${week}`)).toBeVisible()
}

// Por la respuesta y no por la UI: si falla, el test lo dice con el mensaje del server.
async function save(
  page: Page,
  method: 'POST' | 'PATCH',
  path: string,
  action: () => Promise<unknown> = () => page.getByRole('button', { name: 'Guardar' }).click(),
): Promise<Response> {
  const saved = page.waitForResponse(
    r => new URL(r.url()).pathname === path && r.request().method() === method,
  )
  await action()
  const response = await saved
  expect(response.ok(), await response.text()).toBe(true)
  return response
}
