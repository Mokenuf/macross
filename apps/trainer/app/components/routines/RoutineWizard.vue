<script setup lang="ts">
import {
  type BaseResponse,
  type Client,
  type Exercise,
  type Routine,
  type UpdateRoutine,
} from '@macross/shared'
import { insertNodeAt, removeNode, useSortable } from '@vueuse/integrations/useSortable'

import type { BuilderDay, RoutineBuilderState } from './types'

type StartMode = 'new' | 'copy' | 'template'

interface RoutineWizardProps {
  loading?: boolean
  routine?: Routine
  // Fase o template ya cargado ("Duplicar", "Crear fase"): el wizard arranca sembrado con él.
  source?: Routine
  // Cliente ya elegido ("Crear fase" del dashboard): le gana al de la fuente que se copie.
  client?: Client
  // Arma un template: sin cliente ni "Activar" (el server lo impone igual).
  template?: boolean
}

interface RoutineWizardEmits {
  submit: [UpdateRoutine]
}

const {
  client,
  loading = false,
  routine,
  source,
  template = false,
} = defineProps<RoutineWizardProps>()
const emit = defineEmits<RoutineWizardEmits>()

const { frequencyOptions } = useRoutineOptions()
const { t } = useI18n()
const toast = useToast()

const MAX_DAYS = 7
const DEFAULT_DAYS = 3

const isEdit = computed(() => !!routine)
const firstStep = computed(() => (isEdit.value ? 1 : 0))

const startWeek = computed(() => routine?.startWeek ?? 1)
const hasWorkouts = computed(() =>
  (routine?.days ?? [])
    .flatMap(day => day.blocks)
    .flatMap(block => block.exercises)
    .flatMap(slot => slot.schemes)
    .some(scheme => (scheme.trainedSets ?? 0) > 0),
)

const currentStep = ref(routine || source ? 1 : 0)
const activeDay = ref(0)
const activeRoutine = ref<Routine>()
const blocksEl = ref<HTMLElement | null>(null)
const checkingActive = ref(false)
const copySource = ref<Routine | undefined>(source)
const loadingSource = ref(false)
const replaceModalOpen = ref(false)
const startMode = ref<StartMode>(initialStartMode())
const templateDays = ref('')

const state = reactive<RoutineBuilderState>(initialState())

const { data: sourcesData, pending: sourcesPending } = useFetch<BaseResponse<Routine>>(
  '/api/routines',
  {
    key: 'routine-copy-sources',
    query: { limit: 100, status: 'all' },
    immediate: !routine,
  },
)

const { data: templatesData, pending: templatesPending } = useFetch<BaseResponse<Routine>>(
  '/api/routines',
  {
    key: 'routine-template-sources',
    query: {
      limit: 100,
      template: true,
      daysPerWeek: templateDays,
    },
    immediate: !routine && !template,
  },
)

const fromTemplate = computed(() => startMode.value === 'template')

// La fuente sembrada desde "Duplicar" puede no estar en la primera página: va en los items para
// que el select muestre su nombre al instante.
const sources = computed(() => {
  const rows = (fromTemplate.value ? templatesData.value : sourcesData.value)?.rows ?? []
  const selected = copySource.value
  return selected && !rows.some(row => row.id === selected.id) ? [selected, ...rows] : rows
})

const { data: clientsData } = useFetch<BaseResponse<Client>>('/api/clients', {
  key: 'routine-clients',
  query: { limit: 100 },
})
const clients = computed(() => {
  const rows = clientsData.value?.rows ?? []
  return client && !rows.some(row => row.id === client.id) ? [client, ...rows] : rows
})

const { data: exercisesData } = useFetch<BaseResponse<Exercise>>('/api/exercises', {
  key: 'routine-exercises',
  query: { limit: 100 },
})
const exercises = computed(() => exercisesData.value?.rows ?? [])

const steps = computed(() => {
  const all = [
    { title: t('routines.wizard.step1'), icon: 'i-lucide-flag', value: 0 },
    { title: scopedT('wizard.step2'), icon: 'i-lucide-clipboard-list', value: 1 },
    { title: t('routines.wizard.step3'), icon: 'i-lucide-dumbbell', value: 2 },
  ]
  // En edición no hay "punto de partida": se entra directo a datos + builder.
  return isEdit.value ? all.slice(1) : all
})

const selectedClient = computed<Client | undefined>({
  get: () => clients.value.find(c => c.id === state.clientId),
  set: val => {
    state.clientId = val?.id ?? ''
  },
})

const currentDay = computed(() => state.days[activeDay.value])

// useSortable captura la lista una vez y hay un array por día: el getter resuelve al soltar.
const currentBlocks = computed({
  get: () => currentDay.value?.blocks ?? [],
  set: blocks => {
    if (currentDay.value) currentDay.value.blocks = blocks
  },
})

const duplicateTarget = computed(() => nextEmptyDayIndex(state.days, activeDay.value))

const canDuplicateDay = computed(
  () =>
    !!currentDay.value?.blocks.length &&
    (duplicateTarget.value >= 0 || state.days.length < MAX_DAYS),
)

// Una plantilla no nace de otra plantilla: para eso está "Duplicar".
const startCards = computed(() =>
  template ? START_CARDS.filter(card => card.mode !== 'template') : START_CARDS,
)

const startValid = computed(
  () => startMode.value === 'new' || (!!copySource.value && !loadingSource.value),
)

const step1Valid = computed(
  () => state.name.trim().length > 0 && (template || state.clientId.length > 0),
)

const nextDisabled = computed(
  () =>
    (currentStep.value === 0 && !startValid.value) ||
    (currentStep.value === 1 && !step1Valid.value),
)

const canSubmit = computed(() => state.days.every(dayComplete))

useSortable(blocksEl, currentBlocks, {
  handle: '[data-drag-block]',
  animation: 150,
  ghostClass: 'opacity-40',
  // El contenedor está detrás de un v-else: sin esto no engancha en un día recién creado.
  watchElement: true,
  onUpdate: e => {
    if (e.oldIndex == null || e.newIndex == null) return
    // Se revierte el nodo que ya movió Sortable para que Vue quede como única fuente de verdad.
    removeNode(e.item)
    insertNodeAt(e.from, e.item, e.oldIndex)
    moveBlock(e.oldIndex, e.newIndex)
  },
})

function blankState(): RoutineBuilderState {
  return {
    name: '',
    clientId: client?.id ?? '',
    weeks: 4,
    notes: '',
    activate: true,
    days: Array.from({ length: DEFAULT_DAYS }, makeDay),
  }
}

// Una fase desde plantilla hereda su nombre tal cual: vive en otro listado, no hay homónimo que evitar.
function copyOf(r: Routine) {
  const name = r.isTemplate && !template ? r.name : t('routines.wizard.copyName', { name: r.name })
  const copy = copyFromRoutine(r, name)
  if (template) return { ...copy, clientId: '', activate: false }
  return client ? { ...copy, clientId: client.id } : copy
}

function initialStartMode(): StartMode {
  if (!source) return 'new'
  return source.isTemplate && !template ? 'template' : 'copy'
}

// Los textos que cambian entre fase y template tienen la misma key en los dos namespaces.
function scopedT(key: string) {
  return t(`${template ? 'templates' : 'routines'}.${key}`)
}

function initialState(): RoutineBuilderState {
  if (routine) return seedFromRoutine(routine)
  if (source) return copyOf(source)
  return blankState()
}

function resetState(seed: RoutineBuilderState) {
  Object.assign(state, seed)
  activeDay.value = 0
}

// Cambiar de punto de partida descarta la fuente elegida: una fase no es una plantilla válida y
// viceversa, y quedarse con el árbol sembrado haría que el select no muestre de dónde salió.
function selectStartMode(mode: StartMode) {
  if (startMode.value === mode) return
  startMode.value = mode
  if (copySource.value) clearSource()
}

// Misma razón: una plantilla que no matchea el filtro nuevo ya no está en el select.
function selectTemplateDays(days?: string | null) {
  templateDays.value = days ?? ''
  const selected = copySource.value
  if (days && selected && selected.daysPerWeek !== Number(days)) clearSource()
}

function clearSource() {
  copySource.value = undefined
  resetState(blankState())
}

// El listado trae la rutina sin árbol: la copia necesita el read completo. Si el trainer cambia de
// fuente antes de que vuelva, gana la última elegida.
async function selectSource(selected: Routine | undefined) {
  copySource.value = selected
  if (!selected) return

  const isCurrent = () => copySource.value?.id === selected.id

  loadingSource.value = true
  try {
    const full = await $fetch<Routine>(`/api/routines/${selected.nanoId}`)
    if (isCurrent()) resetState(copyOf(full))
  } catch {
    if (!isCurrent()) return
    copySource.value = undefined
    toast.add({
      title: t(`routines.toasts.${fromTemplate.value ? 'templateSourceError' : 'copySourceError'}`),
      color: 'error',
    })
  } finally {
    if (isCurrent() || !copySource.value) loadingSource.value = false
  }
}

function dayComplete(day: BuilderDay) {
  return isDayComplete(day, startWeek.value)
}

function setDaysCount(n: number) {
  while (state.days.length < n) state.days.push(makeDay())
  while (state.days.length > n) state.days.pop()
  if (activeDay.value > state.days.length - 1) activeDay.value = state.days.length - 1
}

function addDay() {
  if (state.days.length >= MAX_DAYS) return
  state.days.push(makeDay())
  activeDay.value = state.days.length - 1
}

// El día destino conserva su id: es la fila, no el contenido. Reusarla evita retirarla e insertar
// otra por nada (y en edición sería un día vacío que ya existe en la DB).
function duplicateDay() {
  const day = currentDay.value
  if (!day) return

  const target = duplicateTarget.value
  const clone = cloneDay(day, startWeek.value)

  if (target >= 0) {
    state.days[target] = { ...clone, id: state.days[target]?.id }
    activeDay.value = target
    return
  }

  if (state.days.length >= MAX_DAYS) return
  state.days.push(clone)
  activeDay.value = state.days.length - 1
}

function removeDay(index: number) {
  state.days.splice(index, 1)
  if (activeDay.value >= state.days.length) activeDay.value = Math.max(0, state.days.length - 1)
}

function selectDay(index: number) {
  activeDay.value = index
}

function addBlock() {
  currentDay.value?.blocks.push(makeBlock(state.weeks, startWeek.value))
}

function updateBlocks(update: (blocks: BuilderDay['blocks']) => BuilderDay['blocks']) {
  const day = currentDay.value
  if (day) day.blocks = update(day.blocks)
}

function moveBlock(from: number, to: number) {
  updateBlocks(blocks => moveItem(blocks, from, to))
}

function submit() {
  const payload: UpdateRoutine = {
    name: state.name.trim(),
    clientId: template ? undefined : state.clientId || undefined,
    daysPerWeek: state.days.length,
    weeks: state.weeks,
    notes: state.notes.trim() || undefined,
    isTemplate: template,
    activate: !template && state.activate,
    days: state.days.map(d => ({
      id: d.id,
      label: d.label.trim() || undefined,
      blocks: d.blocks
        .map(b => ({
          id: b.id,
          type: b.type,
          notes: b.notes.trim() || undefined,
          schemes: b.schemes.map(scheme => ({
            weekNumber: scheme.weekNumber,
            sets: scheme.sets,
            restSeconds: scheme.restSeconds ?? undefined,
            transitionSeconds: scheme.transitionSeconds ?? undefined,
          })),
          exercises: b.exercises
            .filter(e => e.exercise)
            .map(e => ({
              id: e.id,
              exerciseId: e.exercise!.id,
              optional: e.optional,
              notes: e.notes.trim() || undefined,
              schemes: e.schemes.map(scheme => {
                const sets = blockSetsForWeek(b, scheme.weekNumber)
                return {
                  weekNumber: scheme.weekNumber,
                  reps: schemeReps(scheme, sets),
                  setReps: scheme.setReps
                    ? setRepsFor(scheme, sets).map(reps => reps.trim())
                    : undefined,
                  notes: scheme.notes.trim() || undefined,
                }
              }),
            })),
        }))
        .filter(b => b.exercises.length > 0),
    })),
  }
  emit('submit', payload)
}

// Activar desactiva la fase vigente del cliente (una activa por cliente): que el reemplazo no pase
// en silencio. Si el chequeo falla se guarda igual: el server aplica la misma regla.
async function save() {
  if (isEdit.value || template || !state.activate || !state.clientId) return submit()

  checkingActive.value = true
  try {
    const { rows } = await $fetch<BaseResponse<Routine>>('/api/routines', {
      query: { clientId: state.clientId, status: 'active', limit: 1 },
    })
    activeRoutine.value = rows[0]
  } catch {
    activeRoutine.value = undefined
  } finally {
    checkingActive.value = false
  }

  if (activeRoutine.value) replaceModalOpen.value = true
  else submit()
}

function next() {
  if (currentStep.value < 2) currentStep.value += 1
}

function back() {
  if (currentStep.value > firstStep.value) currentStep.value -= 1
}

const START_CARDS: { mode: StartMode; icon: string }[] = [
  { mode: 'new', icon: 'i-lucide-plus' },
  { mode: 'copy', icon: 'i-lucide-copy' },
  { mode: 'template', icon: 'i-lucide-layout-template' },
]
</script>

<template>
  <div class="space-y-6">
    <UStepper :items="steps" v-model="currentStep" disabled class="w-full" />

    <UAlert
      v-if="hasWorkouts"
      color="warning"
      variant="subtle"
      icon="i-lucide-history"
      :title="t('routines.wizard.inProgressTitle')"
      :description="t('routines.wizard.inProgressHint', { week: startWeek })"
    />

    <LastFeedback
      v-if="!isEdit && !template && currentStep > 0 && selectedClient"
      :client-nano-id="selectedClient.nanoId"
    />

    <div v-if="currentStep === 0" class="space-y-4">
      <div class="grid gap-3" :class="template ? 'sm:grid-cols-2' : 'sm:grid-cols-3'">
        <button
          v-for="card in startCards"
          :key="card.mode"
          type="button"
          class="flex flex-col gap-1.5 rounded-lg border p-4 text-left transition-colors"
          :class="
            startMode === card.mode
              ? 'border-primary bg-primary/8'
              : 'border-default hover:border-primary/50'
          "
          :aria-pressed="startMode === card.mode"
          @click="selectStartMode(card.mode)"
        >
          <UIcon
            :name="card.icon"
            class="size-5"
            :class="startMode === card.mode && 'text-primary'"
          />
          <span class="font-semibold" :class="startMode === card.mode && 'text-highlighted'">{{
            scopedT(`wizard.startCards.${card.mode}.title`)
          }}</span>
          <span class="text-muted text-sm">{{
            scopedT(`wizard.startCards.${card.mode}.description`)
          }}</span>
        </button>
      </div>

      <UFormField
        v-if="fromTemplate"
        :label="t('routines.wizard.templateSource')"
        :description="t('routines.wizard.templateSourceHint')"
      >
        <div class="flex flex-wrap gap-2">
          <USelectMenu
            :model-value="templateDays"
            :items="frequencyOptions"
            value-key="value"
            :search-input="false"
            clear
            leading-icon="i-lucide-calendar-days"
            :placeholder="t('templates.filters.frequencyPlaceholder')"
            :aria-label="t('templates.filters.frequency')"
            class="min-w-40"
            @update:model-value="selectTemplateDays"
          />
          <USelectMenu
            :model-value="copySource"
            :aria-label="t('routines.wizard.templateSource')"
            :items="sources"
            by="id"
            label-key="name"
            :loading="templatesPending || loadingSource"
            :placeholder="t('routines.wizard.templateSourcePlaceholder')"
            class="w-full sm:max-w-md"
            @update:model-value="selectSource"
          />
        </div>
      </UFormField>
      <UFormField
        v-else-if="startMode === 'copy'"
        :label="t('routines.wizard.copySource')"
        :description="scopedT('wizard.copySourceHint')"
      >
        <USelectMenu
          :model-value="copySource"
          :aria-label="t('routines.wizard.copySource')"
          :items="sources"
          by="id"
          label-key="name"
          description-key="client.fullName"
          :filter-fields="['name', 'client.fullName']"
          :loading="sourcesPending || loadingSource"
          :placeholder="t('routines.wizard.copySourcePlaceholder')"
          class="w-full sm:max-w-md"
          @update:model-value="selectSource"
        />
      </UFormField>
    </div>

    <div v-else-if="currentStep === 1" class="grid gap-4 sm:grid-cols-2">
      <UFormField v-if="!template" :label="t('routines.form.client')" class="sm:col-span-2">
        <USelectMenu
          v-model="selectedClient"
          :aria-label="t('routines.form.client')"
          :items="clients"
          by="id"
          label-key="fullName"
          :placeholder="t('routines.form.clientPlaceholder')"
          class="w-full"
        />
      </UFormField>
      <USwitch
        v-if="!isEdit && !template"
        v-model="state.activate"
        :label="t('routines.wizard.activate')"
        :description="t('routines.wizard.activateHint')"
        class="sm:col-span-2"
      />
      <UFormField :label="scopedT('form.name')" class="sm:col-span-2">
        <UInput
          v-model="state.name"
          :placeholder="scopedT('form.namePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('routines.form.daysPerWeek')">
        <div
          class="bg-macross-gray-950 ring-accented inline-flex gap-1 rounded-sm p-0.5 ring ring-inset"
        >
          <UButton
            v-for="n in MAX_DAYS"
            :key="n"
            :label="String(n)"
            size="sm"
            :color="state.days.length === n ? 'primary' : 'neutral'"
            :variant="state.days.length === n ? 'solid' : 'ghost'"
            class="size-9 justify-center rounded-sm px-0"
            @click="setDaysCount(n)"
          />
        </div>
      </UFormField>
      <!-- 4 semanas fijas por fase (regla de negocio) → campo bloqueado -->
      <UFormField :label="t('routines.form.weeks')">
        <UInput
          :model-value="String(state.weeks)"
          disabled
          trailing-icon="i-lucide-lock"
          class="w-full"
        />
        <p class="text-dimmed mt-1 text-xs">{{ t('routines.form.weeksLocked') }}</p>
      </UFormField>
      <UFormField :label="t('routines.form.notes')" class="sm:col-span-2">
        <UTextarea
          v-model="state.notes"
          :placeholder="scopedT('form.notesPlaceholder')"
          class="w-full"
        />
      </UFormField>
    </div>

    <div v-else class="space-y-4">
      <div
        class="bg-macross-gray-950 ring-accented inline-flex flex-wrap items-center gap-1 rounded-sm p-0.5 ring ring-inset"
      >
        <UChip
          v-for="(day, i) in state.days"
          :key="i"
          :show="!dayComplete(day)"
          color="warning"
          size="sm"
          inset
        >
          <UButton
            :label="t('routines.builder.day', { n: i + 1 })"
            :color="activeDay === i ? 'primary' : 'neutral'"
            :variant="activeDay === i ? 'solid' : 'ghost'"
            size="sm"
            class="h-8 rounded-sm px-3.5"
            @click="selectDay(i)"
          />
        </UChip>
        <UButton
          :label="t('routines.builder.addDay')"
          icon="i-lucide-plus"
          color="primary"
          variant="ghost"
          size="sm"
          class="h-8 rounded-sm px-3.5"
          :disabled="state.days.length >= MAX_DAYS"
          @click="addDay"
        />
      </div>

      <div v-if="currentDay" class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <UFormField :label="t('routines.builder.dayLabel')" class="flex-1">
            <UInput
              v-model="currentDay.label"
              :placeholder="t('routines.builder.dayLabelPlaceholder')"
              class="w-full"
            />
          </UFormField>
          <UButton
            :label="t('routines.builder.duplicateDay')"
            icon="i-lucide-copy"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!canDuplicateDay"
            @click="duplicateDay"
          />
          <UButton
            v-if="state.days.length > 1"
            :label="t('routines.builder.removeDay')"
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            size="sm"
            @click="removeDay(activeDay)"
          />
        </div>

        <BaseEmptyState
          v-if="currentDay.blocks.length === 0"
          :message="t('routines.builder.emptyDay')"
        />
        <!-- Contenedor propio: hermanado con el botón de abajo, Sortable lo dejaría arrastrar. -->
        <div v-else ref="blocksEl" class="space-y-4">
          <RoutineBuilderBlock
            v-for="(block, i) in currentDay.blocks"
            :key="i"
            :block
            :index="i"
            :total="currentDay.blocks.length"
            :weeks="state.weeks"
            :start-week="startWeek"
            :options="exercises"
            @remove="updateBlocks(blocks => blocks.toSpliced(i, 1))"
            @remove-exercise="ei => updateBlocks(blocks => removeExerciseAt(blocks, i, ei))"
            @add-exercise="
              updateBlocks(blocks =>
                addExerciseToBlock(blocks, i, makeExercise(state.weeks, startWeek)),
              )
            "
            @group="updateBlocks(blocks => groupWithNext(blocks, i))"
            @move="to => moveBlock(i, to)"
            @set-type="
              type =>
                updateBlocks(blocks =>
                  setBlockType(blocks, i, type, makeExercise(state.weeks, startWeek)),
                )
            "
          />
        </div>

        <UButton
          :label="t('routines.builder.addBlock')"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          @click="addBlock"
        />
      </div>
    </div>

    <div class="flex gap-3 pt-2">
      <UButton
        v-if="currentStep === firstStep"
        :label="t('routines.wizard.cancel')"
        color="neutral"
        variant="ghost"
        :to="template ? '/templates' : '/routines'"
      />
      <UButton
        v-else
        :label="t('routines.wizard.back')"
        color="neutral"
        variant="ghost"
        @click="back"
      />
      <UButton
        v-if="currentStep < 2"
        class="ml-auto"
        :label="t('routines.wizard.next')"
        color="primary"
        :disabled="nextDisabled"
        @click="next"
      />
      <UButton
        v-else
        class="ml-auto"
        :label="t('routines.wizard.save')"
        color="primary"
        :loading="loading || checkingActive"
        :disabled="!canSubmit"
        @click="save"
      />
    </div>

    <BaseConfirmModal
      v-model:open="replaceModalOpen"
      :title="t('routines.wizard.confirmReplace.title')"
      :confirm-label="t('routines.wizard.confirmReplace.confirm')"
      :loading
      icon="i-lucide-replace"
      @confirm="submit"
    >
      {{
        t('routines.wizard.confirmReplace.message', {
          client: selectedClient?.fullName ?? '',
          name: activeRoutine?.name ?? '',
        })
      }}
    </BaseConfirmModal>
  </div>
</template>
