import { expect, type APIRequestContext } from '@playwright/test'

import { TRAINER_URL } from './env'

export async function rows<T>(
  request: APIRequestContext,
  path: string,
  params: Record<string, string | number> = {},
): Promise<T[]> {
  const response = await request.get(`${TRAINER_URL}${path}`, { params: { limit: 100, ...params } })
  expect(response.ok(), await response.text()).toBe(true)
  return ((await response.json()) as { rows: T[] }).rows
}
