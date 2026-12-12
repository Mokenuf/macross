import { expect, test as setup, type APIRequestContext, type Page } from '@playwright/test'

import { EXERCISES } from './data'
import { ACCOUNTS, AUTH_STATE, CLIENT_URL, LOCAL_SUPABASE_HOST, PASSWORD, TRAINER_URL } from './env'
import { open } from './navigation'

// En serie: si el guard falla, no se loguea ni se escribe nada.
setup.describe.configure({ mode: 'serial' })

// Mira el server que corre, no un .env: Nuxt serializa el config público en el HTML.
setup('las dos apps apuntan a la base local', async ({ request }) => {
  await Promise.all(
    [TRAINER_URL, CLIENT_URL].map(async url => {
      const html = await (await request.get(`${url}/auth/login`)).text()
      expect(html, `${url} no apunta a ${LOCAL_SUPABASE_HOST}`).toContain(LOCAL_SUPABASE_HOST)
    }),
  )
})

setup('sesión del trainer', async ({ page }) => {
  await login(page, TRAINER_URL, ACCOUNTS.trainer)
  await page.context().storageState({ path: AUTH_STATE.trainer })
})

setup('sesión del cliente e2e', async ({ page }) => {
  await login(page, CLIENT_URL, ACCOUNTS.client)
  await page.context().storageState({ path: AUTH_STATE.client })
})

// La RLS deja insertar ejercicios solo a managers.
setup('ejercicios del loop', async ({ page }) => {
  await login(page, TRAINER_URL, ACCOUNTS.manager)

  const muscleGroups = await rows<{ id: string; slug: string }>(page.request, '/api/muscle-groups')
  const units = await rows<{ id: string; kind: string; isDefault: boolean }>(
    page.request,
    '/api/units',
  )
  const unitId = {
    count: units.find(unit => unit.kind === 'count' && unit.isDefault)?.id,
    time: units.find(unit => unit.kind === 'time')?.id,
  }

  await Promise.all(
    Object.values(EXERCISES).map(async exercise => {
      const muscleGroupId = muscleGroups.find(group => group.slug === exercise.muscleGroup)?.id
      expect(muscleGroupId, `falta el grupo muscular ${exercise.muscleGroup}`).toBeTruthy()
      expect(unitId[exercise.unit], `falta una unidad ${exercise.unit}`).toBeTruthy()

      const response = await page.request.post(`${TRAINER_URL}/api/exercises`, {
        data: {
          nameEs: exercise.nameEs,
          nameEn: exercise.nameEn,
          unitId: unitId[exercise.unit],
          muscleGroupIds: [muscleGroupId],
        },
      })
      // 409 = ya existe de una corrida anterior.
      expect([200, 201, 409], await response.text()).toContain(response.status())
    }),
  )
})

async function login(page: Page, baseURL: string, email: string) {
  await open(page, `${baseURL}/auth/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForURL(url => !url.pathname.startsWith('/auth'))
}

async function rows<T>(request: APIRequestContext, path: string): Promise<T[]> {
  const response = await request.get(`${TRAINER_URL}${path}`, { params: { limit: 100 } })
  expect(response.ok(), await response.text()).toBe(true)
  return ((await response.json()) as { rows: T[] }).rows
}
