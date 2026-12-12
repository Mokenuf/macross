import { expect, type Locator } from '@playwright/test'

import type { E2EExercise } from './data'
import { chooseOption, fillNumber } from './ui'

export async function pickExercise(combobox: Locator, exercise: E2EExercise) {
  await combobox.click()
  await combobox.fill(exercise.nameEs)
  await chooseOption(combobox.page(), exercise.nameEs)
}

// Una sola celda por fila: "Aplicar a las siguientes" llena el resto.
export async function editRounds(
  block: Locator,
  letter: string,
  fields: Record<string, number>,
  week = 1,
) {
  await block.getByRole('button', { name: `Bloque ${letter} · Sem ${week}` }).click()
  const popover = block.page().getByRole('dialog')
  for (const [label, value] of Object.entries(fields)) {
    // oxlint-disable-next-line no-await-in-loop -- los campos se llenan de a uno
    await fillNumber(popover.getByLabel(label), value)
  }
  await popover.getByRole('button', { name: 'Aplicar a las siguientes' }).click()
  await expect(popover).toBeHidden()
}

export async function editAmount(block: Locator, exercise: E2EExercise, amount: string, week = 1) {
  await block.getByRole('button', { name: `${exercise.nameEs} · Sem ${week}` }).click()
  const popover = block.page().getByRole('dialog')
  await popover.getByRole('textbox').fill(amount)
  await popover.getByRole('button', { name: 'Aplicar a las siguientes' }).click()
  await expect(popover).toBeHidden()
}
