<script setup lang="ts">
import * as locales from '@nuxt/ui/locale'

const { locale } = useI18n()

const booting = ref(true)

useHead({
  titleTemplate: '%s | Macros for Progress',
})

onMounted(() => {
  // El rAF le da un frame al primer paint: apagar el splash en el mismo tick lo hace parpadear.
  requestAnimationFrame(() => (booting.value = false))
})
</script>

<template>
  <UApp :locale="locales[locale]">
    <NuxtPwaAssets />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <!-- Después del layout: su UIcon es asíncrono solo en SSR y, adelante, corre el prefijo de useId
         de la page; los label quedaban apuntando a ids que los input ya no tenían. -->
    <AppSplash v-if="booting" />
  </UApp>
</template>
