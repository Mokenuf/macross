<script setup lang="ts">
import type { BlockType, Exercise } from '@macross/shared'
import { BlockTypes } from '@macross/shared'
import { insertNodeAt, removeNode, useSortable } from '@vueuse/integrations/useSortable'

import type { BuilderBlock, BuilderBlockScheme, BuilderExercise, BuilderScheme } from './types'

interface RoutineBuilderBlockProps {
  block: BuilderBlock
  index: number
  total: number
  weeks: number
  startWeek: number
  options: Exercise[]
}

interface RoutineBuilderBlockEmits {
  remove: []
  removeExercise: [number]
  addExercise: []
  group: []
  move: [number]
  setType: [BlockType]
}

const { block, index, options, startWeek, total, weeks } = defineProps<RoutineBuilderBlockProps>()
const emit = defineEmits<RoutineBuilderBlockEmits>()

const { t, locale } = useI18n()
const { localizedName } = useLocalizedName()

const editing = ref<{ exercise: number; week: number } | null>(null)
const open = ref(true)
const rowsEl = ref<HTMLElement | null>(null)

const nameKey = computed(() => (locale.value === 'en' ? 'nameEn' : 'nameEs'))
const blockLetter = computed(() => String.fromCharCode(65 + index))
// En un bloque de un solo ejercicio la nota del bloque sería un segundo lugar para escribir lo
// mismo que la nota del ejercicio.
const isGrouped = computed(() => block.exercises.length > 1)
const isLast = computed(() => index === total - 1)
// El `+` es la semántica de la agrupación (se hacen juntos), no un separador cualquiera.
const summary = computed(() => block.exercises.map(exerciseName).join(' + '))

// Keyeado por índice: `block` apunta a otro objeto al reordenar, el getter resuelve al soltar.
const exercises = computed({
  get: () => block.exercises,
  set: value => {
    block.exercises = value
  },
})

useSortable(rowsEl, exercises, {
  handle: '[data-drag-slot]',
  animation: 150,
  ghostClass: 'opacity-40',
  onUpdate: e => {
    if (e.oldIndex == null || e.newIndex == null) return
    // Se revierte el nodo que ya movió Sortable para que Vue quede como única fuente de verdad.
    removeNode(e.item)
    insertNodeAt(e.from, e.item, e.oldIndex)
    moveExercise(e.oldIndex, e.newIndex)
  },
})

let snapshot: BuilderScheme | BuilderBlockScheme | null = null

// Sin scheme para esa semana la celda no aplica: el ejercicio se agregó cuando la semana ya estaba
// cerrada. Se recorre el rango y se busca, igual que el desarme del server.
function cells(exercise: BuilderExercise) {
  return Array.from({ length: weeks }, (_, i) => {
    const week = i + 1
    return { week, scheme: exercise.schemes.find(scheme => scheme.weekNumber === week) }
  })
}

function roundCells() {
  return Array.from({ length: weeks }, (_, i) => {
    const week = i + 1
    return { week, scheme: block.schemes.find(scheme => scheme.weekNumber === week) }
  })
}

function moveExercise(from: number, to: number) {
  exercises.value = moveItem(exercises.value, from, to)
}

function exerciseName(exercise: BuilderExercise) {
  return exercise.exercise ? localizedName(exercise.exercise) : t('routines.builder.noExercise')
}

function selectedExercise(exercise: BuilderExercise) {
  return options.find(option => option.id === exercise.exercise?.id)
}

function selectExercise(exercise: BuilderExercise, value: Exercise | undefined) {
  exercise.exercise = value
    ? {
        id: value.id,
        nameEs: value.nameEs,
        nameEn: value.nameEn,
        unit: {
          id: value.unit.id,
          nameEs: value.unit.nameEs,
          nameEn: value.unit.nameEn,
          kind: value.unit.kind,
        },
      }
    : null
}

function amountLabel(exercise: BuilderExercise) {
  return exercise.exercise ? localizedName(exercise.exercise.unit) : t('routines.builder.amount')
}

function isLocked(scheme: BuilderScheme) {
  return isSchemeLocked(scheme, startWeek)
}

function lockReason(scheme: BuilderScheme) {
  return scheme.trainedSets > 0
    ? t('routines.builder.lockedTrained')
    : t('routines.builder.lockedPast')
}

function isRoundsLocked(scheme: BuilderBlockScheme) {
  return isBlockSchemeLocked(block, scheme, startWeek)
}

function roundsLockReason(scheme: BuilderBlockScheme) {
  return scheme.weekNumber < startWeek
    ? t('routines.builder.lockedPast')
    : t('routines.builder.lockedTrained')
}

function setsFor(scheme: BuilderScheme) {
  return blockSetsForWeek(block, scheme.weekNumber)
}

function cellPreview(scheme: BuilderScheme) {
  return schemeReps(scheme, setsFor(scheme)) || '—'
}

function togglePerSet(scheme: BuilderScheme, perSet: boolean) {
  if (perSet) {
    scheme.setReps = Array.from({ length: setsFor(scheme) }, () => scheme.reps)
  } else {
    scheme.reps = scheme.setReps?.[0] ?? scheme.reps
    scheme.setReps = null
  }
}

function setRepAt(scheme: BuilderScheme, i: number, value: string) {
  scheme.setReps = setRepsFor(scheme, setsFor(scheme)).with(i, value)
}

function roundsPreview(scheme: BuilderBlockScheme) {
  return scheme.restSeconds === null ? `${scheme.sets}` : `${scheme.sets} · ${scheme.restSeconds}s`
}

function isEditing(row: number, week: number) {
  return editing.value?.exercise === row && editing.value.week === week
}

function toggleCell(row: number, scheme: BuilderScheme | BuilderBlockScheme, isOpen: boolean) {
  editing.value = isOpen ? { exercise: row, week: scheme.weekNumber } : null
  snapshot = isOpen ? { ...scheme } : null
}

function cancelCell(scheme: BuilderScheme | BuilderBlockScheme) {
  if (snapshot) Object.assign(scheme, snapshot)
  editing.value = null
}

// Un ejercicio nuevo nace con las N semanas en blanco y el día no se puede guardar hasta llenarlas:
// sin esto, cargar una prescripción que no progresa cuesta cuatro popovers.
function applyToRest(exercise: BuilderExercise, scheme: BuilderScheme) {
  for (const target of exercise.schemes) {
    if (target.weekNumber <= scheme.weekNumber || isLocked(target)) continue
    target.reps = scheme.reps
    target.setReps = scheme.setReps ? [...scheme.setReps] : null
  }
  editing.value = null
}

function applyRoundsToRest(scheme: BuilderBlockScheme) {
  for (const target of block.schemes) {
    if (target.weekNumber <= scheme.weekNumber || isRoundsLocked(target)) continue
    target.sets = scheme.sets
    target.restSeconds = scheme.restSeconds
    target.transitionSeconds = scheme.transitionSeconds
  }
  editing.value = null
}

const ROUNDS_ROW = -1
const TYPES: BlockType[] = [BlockTypes.single, BlockTypes.superset, BlockTypes.dropset]
</script>

<template>
  <div
    role="group"
    :aria-label="t('routines.builder.block', { letter: blockLetter })"
    class="border-default overflow-hidden rounded-lg border"
  >
    <UCollapsible v-model:open="open" :unmount-on-hide="false">
      <div
        class="bg-primary/8 flex cursor-pointer items-center gap-2.5 px-3 py-2"
        :class="open ? 'border-default border-b' : ''"
      >
        <UIcon
          name="i-lucide-grip-vertical"
          data-drag-block
          class="text-dimmed size-4 shrink-0 cursor-grab active:cursor-grabbing"
          @click.stop
        />
        <UIcon
          :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
          class="text-dimmed size-4"
        />
        <span class="font-logo text-primary text-lg leading-none">{{ blockLetter }}</span>

        <div
          class="bg-macross-gray-950 ring-accented inline-flex gap-1 rounded-sm p-0.5 ring ring-inset"
          @click.stop
        >
          <UButton
            v-for="type in TYPES"
            :key="type"
            :label="t(`routines.builder.blockTypes.${type}`)"
            size="sm"
            :color="block.type === type ? 'primary' : 'neutral'"
            :variant="block.type === type ? 'solid' : 'ghost'"
            class="h-8 rounded-sm px-3.5"
            @click="emit('setType', type)"
          />
        </div>

        <span v-if="!open" class="text-muted min-w-0 flex-1 truncate text-sm">{{ summary }}</span>

        <div class="ml-auto flex items-center gap-1" @click.stop>
          <UTooltip :text="t('routines.builder.moveUp')">
            <UButton
              icon="i-lucide-chevron-up"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="index === 0"
              @click="emit('move', index - 1)"
            />
          </UTooltip>
          <UTooltip :text="t('routines.builder.moveDown')">
            <UButton
              icon="i-lucide-chevron-down"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="isLast"
              @click="emit('move', index + 1)"
            />
          </UTooltip>
          <UTooltip :text="t('routines.builder.groupWithNext')">
            <UButton
              icon="i-lucide-combine"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="isLast"
              @click="emit('group')"
            />
          </UTooltip>
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            size="xs"
            @click="emit('remove')"
          />
        </div>
      </div>

      <template #content>
        <div class="space-y-3 p-3">
          <div class="overflow-x-auto">
            <table class="w-full table-fixed text-sm">
              <thead>
                <tr class="text-dimmed text-[10px] uppercase">
                  <th class="w-2/5 px-2 py-1.5" />
                  <th v-for="w in weeks" :key="w" class="px-2 py-1.5 text-center font-semibold">
                    {{ t('routines.builder.week', { n: w }) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr class="border-default border-b">
                  <td
                    class="text-dimmed px-2 py-1.5 text-[10px] font-semibold tracking-widest uppercase"
                  >
                    {{
                      isGrouped ? t('routines.builder.roundsRow') : t('routines.builder.setsRow')
                    }}
                  </td>
                  <td
                    v-for="{ week, scheme } in roundCells()"
                    :key="week"
                    class="px-2 py-1.5 text-center"
                  >
                    <UTooltip
                      v-if="!scheme"
                      :text="t('routines.builder.notApplicable', { n: startWeek })"
                    >
                      <button
                        type="button"
                        aria-disabled="true"
                        :aria-label="
                          t('routines.builder.roundsHeader', { letter: blockLetter, n: week })
                        "
                        class="text-dimmed ring-accented bg-macross-gray-950 font-logo inline-flex min-w-13 cursor-not-allowed justify-center rounded-sm px-2.5 py-2 text-lg leading-none ring ring-inset"
                      >
                        —
                      </button>
                    </UTooltip>
                    <UTooltip v-else-if="isRoundsLocked(scheme)" :text="roundsLockReason(scheme)">
                      <button
                        type="button"
                        aria-disabled="true"
                        :aria-label="
                          t('routines.builder.roundsHeader', { letter: blockLetter, n: week })
                        "
                        class="text-dimmed ring-accented bg-macross-gray-950 font-logo inline-flex min-w-13 cursor-not-allowed items-center justify-center gap-1 rounded-sm px-2.5 py-2 text-lg leading-none ring ring-inset"
                      >
                        <UIcon name="i-lucide-lock" class="size-3" />
                        {{ roundsPreview(scheme) }}
                      </button>
                    </UTooltip>
                    <UPopover
                      v-else
                      :open="isEditing(ROUNDS_ROW, week)"
                      @update:open="isOpen => toggleCell(ROUNDS_ROW, scheme, isOpen)"
                    >
                      <button
                        type="button"
                        :aria-label="
                          t('routines.builder.roundsHeader', { letter: blockLetter, n: week })
                        "
                        class="bg-macross-gray-950 font-logo inline-flex min-w-13 justify-center rounded-sm px-2.5 py-2 text-lg leading-none ring transition-colors ring-inset"
                        :class="
                          isEditing(ROUNDS_ROW, week)
                            ? 'text-macross-bronze-soft ring-primary'
                            : 'text-primary ring-accented hover:ring-primary'
                        "
                      >
                        {{ roundsPreview(scheme) }}
                      </button>

                      <template #content>
                        <div class="w-64 space-y-3 p-3">
                          <p
                            class="text-primary text-[10px] font-semibold tracking-widest uppercase"
                          >
                            {{
                              t('routines.builder.roundsHeader', { letter: blockLetter, n: week })
                            }}
                          </p>
                          <div class="flex items-center justify-between gap-3">
                            <span class="text-muted text-xs">
                              {{
                                isGrouped
                                  ? t('routines.builder.rounds')
                                  : t('routines.builder.sets')
                              }}
                            </span>
                            <UInputNumber
                              v-model="scheme.sets"
                              :min="1"
                              :aria-label="
                                isGrouped
                                  ? t('routines.builder.rounds')
                                  : t('routines.builder.sets')
                              "
                              size="sm"
                              class="w-28"
                            />
                          </div>
                          <div class="flex items-center justify-between gap-3">
                            <span class="text-muted text-xs">{{ t('routines.builder.rest') }}</span>
                            <UInputNumber
                              v-model="scheme.restSeconds"
                              :min="0"
                              :aria-label="t('routines.builder.rest')"
                              :placeholder="t('routines.builder.restPlaceholder')"
                              size="sm"
                              class="w-28"
                            />
                          </div>
                          <div v-if="isGrouped" class="flex items-center justify-between gap-3">
                            <span class="text-muted text-xs">{{
                              t('routines.builder.transition')
                            }}</span>
                            <UInputNumber
                              v-model="scheme.transitionSeconds"
                              :min="0"
                              :aria-label="t('routines.builder.transition')"
                              :placeholder="t('routines.builder.transitionPlaceholder')"
                              size="sm"
                              class="w-28"
                            />
                          </div>
                          <p v-if="isGrouped" class="text-dimmed text-xs">
                            {{ t('routines.builder.transitionHint') }}
                          </p>
                          <UButton
                            :label="t('routines.builder.applyToRest')"
                            icon="i-lucide-arrow-right-to-line"
                            color="neutral"
                            variant="ghost"
                            size="xs"
                            block
                            :disabled="week >= weeks"
                            @click="applyRoundsToRest(scheme)"
                          />
                          <div class="flex gap-2">
                            <UButton
                              :label="t('common.actions.cancel')"
                              color="neutral"
                              variant="ghost"
                              size="xs"
                              block
                              @click="cancelCell(scheme)"
                            />
                            <UButton
                              :label="t('routines.builder.cellDone')"
                              color="primary"
                              size="xs"
                              block
                              @click="editing = null"
                            />
                          </div>
                        </div>
                      </template>
                    </UPopover>
                  </td>
                </tr>
              </tbody>
              <tbody ref="rowsEl">
                <tr v-for="(exercise, ei) in exercises" :key="ei">
                  <td class="px-2 py-1.5">
                    <div class="flex items-center gap-1">
                      <UIcon
                        v-if="isGrouped"
                        name="i-lucide-grip-vertical"
                        data-drag-slot
                        class="text-dimmed size-4 shrink-0 cursor-grab active:cursor-grabbing"
                      />
                      <div class="min-w-0 flex-1">
                        <UInputMenu
                          :model-value="selectedExercise(exercise)"
                          :items="options"
                          by="id"
                          :label-key="nameKey"
                          variant="none"
                          open-on-click
                          :placeholder="t('routines.builder.exercisePlaceholder')"
                          class="w-full"
                          @update:model-value="value => selectExercise(exercise, value)"
                        />
                        <p v-if="exercise.exercise" class="text-dimmed -mt-2 px-3 text-xs">
                          {{ localizedName(exercise.exercise.unit) }}
                        </p>
                      </div>
                      <UBadge
                        v-if="exercise.optional"
                        :label="t('routines.builder.optional')"
                        color="neutral"
                        size="sm"
                      />
                      <UPopover>
                        <UButton
                          icon="i-lucide-ellipsis-vertical"
                          color="neutral"
                          variant="ghost"
                          size="xs"
                        />
                        <template #content>
                          <div class="w-64 space-y-3 p-3">
                            <p
                              class="text-primary text-[10px] font-semibold tracking-widest uppercase"
                            >
                              {{ exerciseName(exercise) }}
                            </p>
                            <UCheckbox
                              v-model="exercise.optional"
                              :label="t('routines.builder.optional')"
                              :description="t('routines.builder.optionalHint')"
                              :ui="{ icon: 'size-3' }"
                            />
                            <UTextarea
                              v-model="exercise.notes"
                              :rows="2"
                              :placeholder="t('routines.builder.exerciseNotesPlaceholder')"
                              class="w-full"
                            />
                            <div v-if="isGrouped" class="flex gap-2">
                              <UButton
                                :label="t('routines.builder.moveUp')"
                                icon="i-lucide-chevron-up"
                                color="neutral"
                                variant="ghost"
                                size="xs"
                                block
                                :disabled="ei === 0"
                                @click="moveExercise(ei, ei - 1)"
                              />
                              <UButton
                                :label="t('routines.builder.moveDown')"
                                icon="i-lucide-chevron-down"
                                color="neutral"
                                variant="ghost"
                                size="xs"
                                block
                                :disabled="ei === exercises.length - 1"
                                @click="moveExercise(ei, ei + 1)"
                              />
                            </div>
                            <UButton
                              :label="t('routines.builder.removeExercise')"
                              icon="i-lucide-trash-2"
                              color="error"
                              variant="ghost"
                              size="xs"
                              block
                              @click="emit('removeExercise', ei)"
                            />
                          </div>
                        </template>
                      </UPopover>
                    </div>
                  </td>
                  <td
                    v-for="{ week, scheme } in cells(exercise)"
                    :key="week"
                    class="px-2 py-1.5 text-center"
                  >
                    <UTooltip
                      v-if="!scheme"
                      :text="t('routines.builder.notApplicable', { n: startWeek })"
                    >
                      <button
                        type="button"
                        aria-disabled="true"
                        :aria-label="
                          t('routines.builder.cellLabel', { name: exerciseName(exercise), n: week })
                        "
                        class="text-dimmed bg-macross-gray-950 ring-accented font-logo inline-flex min-w-13 cursor-not-allowed justify-center rounded-sm px-2.5 py-2 text-lg leading-none ring ring-inset"
                      >
                        —
                      </button>
                    </UTooltip>
                    <UTooltip v-else-if="isLocked(scheme)" :text="lockReason(scheme)">
                      <button
                        type="button"
                        aria-disabled="true"
                        :aria-label="
                          t('routines.builder.cellLabel', { name: exerciseName(exercise), n: week })
                        "
                        class="text-dimmed bg-macross-gray-950 ring-accented font-logo inline-flex min-w-13 cursor-not-allowed items-center justify-center gap-1 rounded-sm px-2.5 py-2 text-lg leading-none ring ring-inset"
                      >
                        <UIcon name="i-lucide-lock" class="size-3" />
                        {{ cellPreview(scheme) }}
                      </button>
                    </UTooltip>
                    <UPopover
                      v-else
                      :open="isEditing(ei, scheme.weekNumber)"
                      @update:open="isOpen => toggleCell(ei, scheme, isOpen)"
                    >
                      <button
                        type="button"
                        :aria-label="
                          t('routines.builder.cellLabel', {
                            name: exerciseName(exercise),
                            n: scheme.weekNumber,
                          })
                        "
                        class="bg-macross-gray-950 font-logo inline-flex min-w-13 justify-center rounded-sm px-2.5 py-2 text-lg leading-none ring transition-colors ring-inset"
                        :class="
                          isEditing(ei, scheme.weekNumber)
                            ? 'text-macross-bronze-soft ring-primary'
                            : 'text-highlighted ring-accented hover:ring-primary'
                        "
                      >
                        {{ cellPreview(scheme) }}
                      </button>

                      <template #content>
                        <div class="w-60 space-y-3 p-3">
                          <p
                            class="text-primary text-[10px] font-semibold tracking-widest uppercase"
                          >
                            {{
                              t('routines.builder.cellHeader', {
                                name: exerciseName(exercise),
                                n: scheme.weekNumber,
                              })
                            }}
                          </p>
                          <USwitch
                            :model-value="!!scheme.setReps"
                            :label="t('routines.builder.perSet')"
                            :disabled="!scheme.setReps && setsFor(scheme) < 2"
                            size="sm"
                            @update:model-value="perSet => togglePerSet(scheme, perSet)"
                          />
                          <template v-if="scheme.setReps">
                            <div
                              v-for="(reps, i) in setRepsFor(scheme, setsFor(scheme))"
                              :key="i"
                              class="flex items-center justify-between gap-3"
                            >
                              <span class="text-muted text-xs">
                                {{ t('routines.builder.setLabel', { n: i + 1 }) }}
                              </span>
                              <UInput
                                :model-value="reps"
                                :aria-label="t('routines.builder.setLabel', { n: i + 1 })"
                                :placeholder="t('routines.builder.repsPlaceholder')"
                                size="sm"
                                class="w-28"
                                @update:model-value="value => setRepAt(scheme, i, String(value))"
                              />
                            </div>
                          </template>
                          <div v-else class="flex items-center justify-between gap-3">
                            <span class="text-muted text-xs">{{ amountLabel(exercise) }}</span>
                            <UInput
                              v-model="scheme.reps"
                              :aria-label="amountLabel(exercise)"
                              :placeholder="t('routines.builder.repsPlaceholder')"
                              size="sm"
                              class="w-28"
                            />
                          </div>
                          <UButton
                            :label="t('routines.builder.applyToRest')"
                            icon="i-lucide-arrow-right-to-line"
                            color="neutral"
                            variant="ghost"
                            size="xs"
                            block
                            :disabled="scheme.weekNumber >= weeks"
                            @click="applyToRest(exercise, scheme)"
                          />
                          <div class="flex gap-2">
                            <UButton
                              :label="t('common.actions.cancel')"
                              color="neutral"
                              variant="ghost"
                              size="xs"
                              block
                              @click="cancelCell(scheme)"
                            />
                            <UButton
                              :label="t('routines.builder.cellDone')"
                              color="primary"
                              size="xs"
                              block
                              @click="editing = null"
                            />
                          </div>
                        </div>
                      </template>
                    </UPopover>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <UTextarea
            v-if="isGrouped || block.notes"
            v-model="block.notes"
            :rows="1"
            :placeholder="t('routines.builder.blockNotesPlaceholder')"
            class="w-full"
          />

          <UButton
            :label="t('routines.builder.addExerciseToBlock')"
            icon="i-lucide-plus"
            color="neutral"
            variant="ghost"
            size="sm"
            block
            @click="emit('addExercise')"
          />
        </div>
      </template>
    </UCollapsible>
  </div>
</template>
