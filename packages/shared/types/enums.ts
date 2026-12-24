import { z } from 'zod'

export const orderEnum = z.enum(['asc', 'desc'])

export const roleEnum = z.enum(['manager', 'trainer'])
export const Roles = roleEnum.enum

export const clientLevelEnum = z.enum(['beginner', 'intermediate', 'advanced', 'athlete'])
export const ClientLevels = clientLevelEnum.enum

export const clientGoalEnum = z.enum(['hypertrophy', 'strength', 'fat_loss', 'health'])
export const ClientGoals = clientGoalEnum.enum

export const blockTypeEnum = z.enum(['single', 'superset', 'dropset', 'circuit'])
export const BlockTypes = blockTypeEnum.enum

export const unitKindEnum = z.enum(['count', 'time'])
export const UnitKinds = unitKindEnum.enum

export const renewalStatusEnum = z.enum(['finished', 'unassigned', 'expiring'])
export const RenewalStatuses = renewalStatusEnum.enum

export type OrderOptions = z.infer<typeof orderEnum>
export type Role = z.infer<typeof roleEnum>
export type ClientLevel = z.infer<typeof clientLevelEnum>
export type ClientGoal = z.infer<typeof clientGoalEnum>
export type BlockType = z.infer<typeof blockTypeEnum>
export type UnitKind = z.infer<typeof unitKindEnum>
export type RenewalStatus = z.infer<typeof renewalStatusEnum>
