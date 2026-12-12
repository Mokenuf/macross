// El E2E espera esta marca: un input que se llena antes de hidratar vuelve a '' con el v-model.
export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.hook('app:suspense:resolve', () => {
    document.documentElement.dataset.hydrated = ''
  })
})
