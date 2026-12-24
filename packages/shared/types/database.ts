export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      clients: {
        Row: {
          available_equipment: string | null
          avatar_url: string | null
          birth_date: string | null
          created_at: string
          deleted_at: string | null
          desired_weekly_frequency: number | null
          email: string
          full_name: string
          goal: string[] | null
          height_cm: number | null
          id: string
          injuries: string | null
          level: string | null
          nano_id: string
          notes: string | null
          phone: string | null
          trainer_id: string
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          available_equipment?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          deleted_at?: string | null
          desired_weekly_frequency?: number | null
          email: string
          full_name: string
          goal?: string[] | null
          height_cm?: number | null
          id: string
          injuries?: string | null
          level?: string | null
          nano_id?: string
          notes?: string | null
          phone?: string | null
          trainer_id: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          available_equipment?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          deleted_at?: string | null
          desired_weekly_frequency?: number | null
          email?: string
          full_name?: string
          goal?: string[] | null
          height_cm?: number | null
          id?: string
          injuries?: string | null
          level?: string | null
          nano_id?: string
          notes?: string | null
          phone?: string | null
          trainer_id?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'clients_trainer_id_fkey'
            columns: ['trainer_id']
            isOneToOne: false
            referencedRelation: 'trainers'
            referencedColumns: ['id']
          },
        ]
      }
      equipment: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          name_en: string | null
          name_es: string
          nano_id: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_es: string
          nano_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_es?: string
          nano_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      exercise_muscle_groups: {
        Row: {
          created_at: string
          exercise_id: string
          id: string
          muscle_group_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          id?: string
          muscle_group_id: string
        }
        Update: {
          created_at?: string
          exercise_id?: string
          id?: string
          muscle_group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'exercise_muscle_groups_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'exercise_muscle_groups_muscle_group_id_fkey'
            columns: ['muscle_group_id']
            isOneToOne: false
            referencedRelation: 'muscle_groups'
            referencedColumns: ['id']
          },
        ]
      }
      exercises: {
        Row: {
          created_at: string
          deleted_at: string | null
          description_en: string | null
          description_es: string | null
          equipment_id: string | null
          id: string
          name_en: string | null
          name_es: string
          nano_id: string
          slug: string | null
          trainer_id: string
          unit_id: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description_en?: string | null
          description_es?: string | null
          equipment_id?: string | null
          id?: string
          name_en?: string | null
          name_es: string
          nano_id?: string
          slug?: string | null
          trainer_id: string
          unit_id: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description_en?: string | null
          description_es?: string | null
          equipment_id?: string | null
          id?: string
          name_en?: string | null
          name_es?: string
          nano_id?: string
          slug?: string | null
          trainer_id?: string
          unit_id?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'exercises_equipment_id_fkey'
            columns: ['equipment_id']
            isOneToOne: false
            referencedRelation: 'equipment'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'exercises_trainer_id_fkey'
            columns: ['trainer_id']
            isOneToOne: false
            referencedRelation: 'trainers'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'exercises_unit_id_fkey'
            columns: ['unit_id']
            isOneToOne: false
            referencedRelation: 'units'
            referencedColumns: ['id']
          },
        ]
      }
      muscle_groups: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          name_en: string | null
          name_es: string
          nano_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_es: string
          nano_id?: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_es?: string
          nano_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      routine_block_schemes: {
        Row: {
          created_at: string
          id: string
          rest_seconds: number | null
          routine_block_id: string
          sets: number
          transition_seconds: number | null
          updated_at: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rest_seconds?: number | null
          routine_block_id: string
          sets: number
          transition_seconds?: number | null
          updated_at?: string
          week_number: number
        }
        Update: {
          created_at?: string
          id?: string
          rest_seconds?: number | null
          routine_block_id?: string
          sets?: number
          transition_seconds?: number | null
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: 'routine_block_schemes_routine_block_id_fkey'
            columns: ['routine_block_id']
            isOneToOne: false
            referencedRelation: 'routine_blocks'
            referencedColumns: ['id']
          },
        ]
      }
      routine_blocks: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          notes: string | null
          routine_day_id: string
          sort_order: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          routine_day_id: string
          sort_order: number
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          routine_day_id?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_blocks_routine_day_id_fkey'
            columns: ['routine_day_id']
            isOneToOne: false
            referencedRelation: 'routine_days'
            referencedColumns: ['id']
          },
        ]
      }
      routine_days: {
        Row: {
          created_at: string
          day_number: number
          deleted_at: string | null
          id: string
          label: string | null
          nano_id: string
          routine_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_number: number
          deleted_at?: string | null
          id?: string
          label?: string | null
          nano_id?: string
          routine_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_number?: number
          deleted_at?: string | null
          id?: string
          label?: string | null
          nano_id?: string
          routine_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_days_routine_id_fkey'
            columns: ['routine_id']
            isOneToOne: false
            referencedRelation: 'routines'
            referencedColumns: ['id']
          },
        ]
      }
      routine_exercise_schemes: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          reps: string
          routine_exercise_id: string
          set_reps: string[] | null
          updated_at: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          reps: string
          routine_exercise_id: string
          set_reps?: string[] | null
          updated_at?: string
          week_number: number
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          reps?: string
          routine_exercise_id?: string
          set_reps?: string[] | null
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: 'routine_exercise_schemes_routine_exercise_id_fkey'
            columns: ['routine_exercise_id']
            isOneToOne: false
            referencedRelation: 'routine_exercises'
            referencedColumns: ['id']
          },
        ]
      }
      routine_exercises: {
        Row: {
          created_at: string
          deleted_at: string | null
          exercise_id: string
          id: string
          nano_id: string
          notes: string | null
          optional: boolean
          routine_block_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          exercise_id: string
          id?: string
          nano_id?: string
          notes?: string | null
          optional?: boolean
          routine_block_id: string
          sort_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          exercise_id?: string
          id?: string
          nano_id?: string
          notes?: string | null
          optional?: boolean
          routine_block_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_exercises_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'routine_exercises_routine_block_id_fkey'
            columns: ['routine_block_id']
            isOneToOne: false
            referencedRelation: 'routine_blocks'
            referencedColumns: ['id']
          },
        ]
      }
      routines: {
        Row: {
          active: boolean
          client_feedback: string | null
          client_feedback_at: string | null
          client_id: string | null
          created_at: string
          days_per_week: number
          deleted_at: string | null
          id: string
          is_template: boolean
          name: string
          nano_id: string
          notes: string | null
          trainer_id: string
          updated_at: string
          weeks: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          client_feedback?: string | null
          client_feedback_at?: string | null
          client_id?: string | null
          created_at?: string
          days_per_week: number
          deleted_at?: string | null
          id?: string
          is_template?: boolean
          name: string
          nano_id?: string
          notes?: string | null
          trainer_id: string
          updated_at?: string
          weeks?: number
        }
        Update: {
          active?: boolean
          client_feedback?: string | null
          client_feedback_at?: string | null
          client_id?: string | null
          created_at?: string
          days_per_week?: number
          deleted_at?: string | null
          id?: string
          is_template?: boolean
          name?: string
          nano_id?: string
          notes?: string | null
          trainer_id?: string
          updated_at?: string
          weeks?: number
        }
        Relationships: [
          {
            foreignKeyName: 'routines_client_id_fkey'
            columns: ['client_id']
            isOneToOne: false
            referencedRelation: 'clients'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'routines_trainer_id_fkey'
            columns: ['trainer_id']
            isOneToOne: false
            referencedRelation: 'trainers'
            referencedColumns: ['id']
          },
        ]
      }
      trainers: {
        Row: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          email: string
          full_name: string
          id: string
          nano_id: string
          phone: string | null
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          full_name: string
          id: string
          nano_id?: string
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          full_name?: string
          id?: string
          nano_id?: string
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          is_default: boolean
          kind: string
          name_en: string | null
          name_es: string
          nano_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_default?: boolean
          kind: string
          name_en?: string | null
          name_es: string
          nano_id?: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_default?: boolean
          kind?: string
          name_en?: string | null
          name_es?: string
          nano_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      workout_logs: {
        Row: {
          actual_reps: number | null
          client_id: string
          completed: boolean
          created_at: string
          deleted_at: string | null
          id: string
          logged_at: string
          routine_exercise_scheme_id: string
          set_number: number
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          actual_reps?: number | null
          client_id: string
          completed?: boolean
          created_at?: string
          deleted_at?: string | null
          id?: string
          logged_at?: string
          routine_exercise_scheme_id: string
          set_number: number
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          actual_reps?: number | null
          client_id?: string
          completed?: boolean
          created_at?: string
          deleted_at?: string | null
          id?: string
          logged_at?: string
          routine_exercise_scheme_id?: string
          set_number?: number
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'workout_logs_client_id_fkey'
            columns: ['client_id']
            isOneToOne: false
            referencedRelation: 'clients'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'workout_logs_routine_exercise_scheme_id_fkey'
            columns: ['routine_exercise_scheme_id']
            isOneToOne: false
            referencedRelation: 'routine_exercise_schemes'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit_block: { Args: { _block_id: string }; Returns: boolean }
      can_edit_day: { Args: { _day_id: string }; Returns: boolean }
      can_edit_routine: { Args: { _routine_id: string }; Returns: boolean }
      can_edit_routine_exercise: { Args: { _slot_id: string }; Returns: boolean }
      can_log_scheme: { Args: { _scheme_id: string }; Returns: boolean }
      can_view_block: { Args: { _block_id: string }; Returns: boolean }
      can_view_day: { Args: { _day_id: string }; Returns: boolean }
      can_view_exercise: { Args: { _exercise_id: string }; Returns: boolean }
      can_view_routine: { Args: { _routine_id: string }; Returns: boolean }
      can_view_routine_exercise: { Args: { _slot_id: string }; Returns: boolean }
      client_training_days: {
        Args: { _client_id?: string; _since?: string }
        Returns: {
          active: boolean
          client_id: string
          days_per_week: number
          routine_created_at: string
          routine_id: string
          routine_name: string
          training_days: string[]
        }[]
      }
      clients_without_active_routine: { Args: Record<PropertyKey, never>; Returns: string[] }
      generate_nanoid: { Args: { size?: number }; Returns: string }
      get_user_role: { Args: Record<PropertyKey, never>; Returns: string }
      is_active_client: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_my_client: { Args: { _client_id: string }; Returns: boolean }
      is_my_trainer: { Args: { _trainer_id: string }; Returns: boolean }
      save_routine_feedback: {
        Args: { _feedback: string; _routine_id: string }
        Returns: {
          client_feedback: string
          client_feedback_at: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
