import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // Al oeste de UTC y sin horario de verano: lo que dependa sin saberlo de la zona del proceso
    // falla acá y no en producción.
    env: { TZ: 'Pacific/Honolulu' },
  },
})
