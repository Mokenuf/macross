import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['test/unit/**/*.test.ts'],
          environment: 'node',
          globals: true,
          // Al oeste de UTC y sin horario de verano: lo que dependa sin saberlo de la zona del proceso
          // falla acá y no en producción.
          env: { TZ: 'Pacific/Honolulu' },
        },
      },
    ],
  },
})
