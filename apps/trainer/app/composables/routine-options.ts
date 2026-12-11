export function useRoutineOptions() {
  const frequencyOptions = Array.from({ length: 7 }, (_, i) => ({
    label: String(i + 1),
    value: String(i + 1),
  }))

  return { frequencyOptions }
}
