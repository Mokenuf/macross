// `birthDate` es una fecha sin hora (`YYYY-MM-DD`): `new Date()` la lee como medianoche UTC, que al
// oeste de UTC cae el día anterior y adelanta el cumpleaños. Se compara por partes, en la zona local.
export function ageFromBirthDate(birthDate: string, now: Date = new Date()): number {
  const [year, month, day] = birthDate.split('-').map(Number) as [number, number, number]
  const birthdayPassed =
    now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day)
  return now.getFullYear() - year - (birthdayPassed ? 0 : 1)
}
