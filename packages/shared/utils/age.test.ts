import { describe, expect, it } from 'vitest'

import { ageFromBirthDate } from './age'

describe('ageFromBirthDate', () => {
  it('cumple años el día del cumpleaños', () => {
    expect(ageFromBirthDate('1990-05-12', new Date(2026, 4, 12, 0, 0))).toBe(36)
  })

  it('la noche anterior todavía no cumplió, aunque en UTC ya sea el día', () => {
    expect(ageFromBirthDate('1990-05-12', new Date(2026, 4, 11, 23, 0))).toBe(35)
  })

  it('un mes antes del cumpleaños no cuenta el año', () => {
    expect(ageFromBirthDate('1990-05-12', new Date(2026, 3, 30))).toBe(35)
  })

  it('nacido el 29 de febrero cumple el 1 de marzo en un año no bisiesto', () => {
    expect(ageFromBirthDate('2000-02-29', new Date(2026, 1, 28))).toBe(25)
    expect(ageFromBirthDate('2000-02-29', new Date(2026, 2, 1))).toBe(26)
  })
})
