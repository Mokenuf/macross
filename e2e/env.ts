import { fileURLToPath } from 'node:url'

// Puertos propios: el E2E nunca toma un `pnpm dev` corriendo en 3000/3001, que podría ser el de `.env.prod`.
export const TRAINER_PORT = 3100
export const CLIENT_PORT = 3101
export const TRAINER_URL = `http://localhost:${TRAINER_PORT}`
export const CLIENT_URL = `http://localhost:${CLIENT_PORT}`

// Sin esquema: el config serializado en el HTML puede escapar las `/`.
export const LOCAL_SUPABASE_HOST = '127.0.0.1:54321'

// Cuentas de supabase/seed.sql.
export const PASSWORD = 'Macross$1234'
export const ACCOUNTS = {
  manager: 'manager@macross.local',
  trainer: 'trainer@macross.local',
  client: 'e2e-client@macross.local',
} as const

export const AUTH_STATE = {
  trainer: authFile('trainer'),
  client: authFile('client'),
} as const

function authFile(role: string) {
  return fileURLToPath(new URL(`./.auth/${role}.json`, import.meta.url))
}
