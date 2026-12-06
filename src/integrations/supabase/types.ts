export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      analyses: {
        Row: {
          candidate_id: string
          company_id: string | null
          created_at: string
          gaps: NonNullable<Json>
          handbook: string
          id: string
          interview_questions: NonNullable<Json>
          match_score: number
          onboarding: NonNullable<Json>
          requirements: string
          strengths: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          company_id?: string | null
          created_at?: string
          gaps?: NonNullable<Json>
          handbook?: string
          id?: string
          interview_questions?: NonNullable<Json>
          match_score: number
          onboarding?: NonNullable<Json>
          requirements: string
          strengths?: NonNullable<Json>
          user_id: string
        }
        Update: {
          candidate_id?: string
          company_id?: string | null
          created_at?: string
          gaps?: NonNullable<Json>
          handbook?: string
          id?: string
          interview_questions?: NonNullable<Json>
          match_score?: number
          onboarding?: NonNullable<Json>
          requirements?: string
          strengths?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analyses_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analyses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: boolean
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: boolean
        }
        Update: {
          key?: string
          updated_at?: string
          value?: boolean
        }
        Relationships: []
      }
      applications: {
        Row: {
          applicant_email: string
          applicant_name: string
          applicant_phone: string
          applicant_user_id: string | null
          company_id: string
          cover_note: string
          created_at: string
          cv_text: string
          id: string
          job_id: string
          job_title: string
          reference_number: string
          resume_file_name: string
          resume_mime_type: string
          resume_storage_path: string
          status: string
        }
        ComputedFields: never
        Insert: {
          applicant_email: string
          applicant_name: string
          applicant_phone?: string
          applicant_user_id?: string | null
          company_id: string
          cover_note?: string
          created_at?: string
          cv_text: string
          id?: string
          job_id: string
          job_title: string
          reference_number: string
          resume_file_name: string
          resume_mime_type: string
          resume_storage_path: string
          status?: string
        }
        Update: {
          applicant_email?: string
          applicant_name?: string
          applicant_phone?: string
          applicant_user_id?: string | null
          company_id?: string
          cover_note?: string
          created_at?: string
          cv_text?: string
          id?: string
          job_id?: string
          job_title?: string
          reference_number?: string
          resume_file_name?: string
          resume_mime_type?: string
          resume_storage_path?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "job_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string
          actor_name: string
          actor_role: string
          actor_user_id: string | null
          company_id: string
          created_at: string
          details: string
          id: string
          target_label: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string
          actor_name: string
          actor_role: string
          actor_user_id?: string | null
          company_id: string
          created_at?: string
          details?: string
          id: string
          target_label: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_name?: string
          actor_role?: string
          actor_user_id?: string | null
          company_id?: string
          created_at?: string
          details?: string
          id?: string
          target_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          company_id: string | null
          created_at: string
          cv_text: string
          full_name: string
          id: string
          job_title: string
          resume_storage_path: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          cv_text: string
          full_name: string
          id?: string
          job_title: string
          resume_storage_path?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          cv_text?: string
          full_name?: string
          id?: string
          job_title?: string
          resume_storage_path?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          city_or_ref: string
          closing_notes: string
          created_at: string
          department: string
          handbook: string
          hiring_manager: string
          hiring_policy: NonNullable<Json>
          id: string
          name: string
          owner_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_or_ref?: string
          closing_notes?: string
          created_at?: string
          department?: string
          handbook?: string
          hiring_manager?: string
          hiring_policy?: NonNullable<Json>
          id: string
          name: string
          owner_user_id?: string | null
          updated_at?: string
        }
        Update: {
          city_or_ref?: string
          closing_notes?: string
          created_at?: string
          department?: string
          handbook?: string
          hiring_manager?: string
          hiring_policy?: NonNullable<Json>
          id?: string
          name?: string
          owner_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      company_memberships: {
        Row: {
          company_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_templates: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          department: string
          handbook: string
          id: string
          is_active: boolean
          requirements: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          department?: string
          handbook?: string
          id: string
          is_active?: boolean
          requirements: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          department?: string
          handbook?: string
          id?: string
          is_active?: boolean
          requirements?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_identities: {
        Row: {
          auth_user_id: string | null
          email: string
          linked_at: string | null
          original_user_id: string
          profile_data: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          email: string
          linked_at?: string | null
          original_user_id: string
          profile_data?: NonNullable<Json>
        }
        Update: {
          auth_user_id?: string | null
          email?: string
          linked_at?: string | null
          original_user_id?: string
          profile_data?: NonNullable<Json>
        }
        Relationships: []
      }
      migration_identity_roles: {
        Row: {
          company_id: string | null
          original_user_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          original_user_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          company_id?: string | null
          original_user_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "migration_identity_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "migration_identity_roles_original_user_id_fkey"
            columns: ["original_user_id"]
            isOneToOne: true
            referencedRelation: "migration_identities"
            referencedColumns: ["original_user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          application_id: string | null
          candidate_name: string
          company_id: string
          created_at: string
          id: string
          is_read: boolean
          job_title: string
          reference_number: string
          resume_storage_path: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          candidate_name: string
          company_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          job_title: string
          reference_number?: string
          resume_storage_path?: string
        }
        Update: {
          application_id?: string | null
          candidate_name?: string
          company_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          job_title?: string
          reference_number?: string
          resume_storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_email_roles: {
        Row: {
          company_id: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          company_id?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "pending_email_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_versions: {
        Row: {
          change_summary: string
          changed_by: string
          changed_by_email: string
          changed_by_name: string
          company_id: string
          created_at: string
          id: string
          new_content: string
          policy_type: string
          previous_content: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          change_summary?: string
          changed_by: string
          changed_by_email?: string
          changed_by_name?: string
          company_id: string
          created_at?: string
          id: string
          new_content: string
          policy_type: string
          previous_content: string
          version_number: number
        }
        Update: {
          change_summary?: string
          changed_by?: string
          changed_by_email?: string
          changed_by_name?: string
          company_id?: string
          created_at?: string
          id?: string
          new_content?: string
          policy_type?: string
          previous_content?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "policy_versions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          job_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id: string
          job_title?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          job_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_request_limits: {
        Row: {
          client_key: string
          timestamps: number[]
        }
        ComputedFields: never
        Insert: {
          client_key: string
          timestamps?: number[]
        }
        Update: {
          client_key?: string
          timestamps?: number[]
        }
        Relationships: []
      }
      staff_email_roles: {
        Row: {
          allow_password_signup: boolean
          company_id: string
          created_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          allow_password_signup?: boolean
          company_id?: string
          created_at?: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          allow_password_signup?: boolean
          company_id?: string
          created_at?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "staff_email_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      used_captcha_nonces: {
        Row: {
          expires_at: number
          nonce: string
        }
        ComputedFields: never
        Insert: {
          expires_at: number
          nonce: string
        }
        Update: {
          expires_at?: number
          nonce?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_company_role: {
        Args: {
          _company_id: string
          _email: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: string
      }
      consume_apply_rate_limit: {
        Args: { _key: string; _max: number; _window: number }
        Returns: number
      }
      consume_captcha_nonce: {
        Args: { _expiry: number; _nonce: string }
        Returns: boolean
      }
      delete_company_application: {
        Args: { _application_id: string; _company_id: string }
        Returns: undefined
      }
      has_company_role: {
        Args: {
          _company_id: string
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_company_member: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      list_public_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          city_or_ref: string
          company_name: string
          department: string
          job_id: string
          requirements: string
          title: string
        }[]
      }
      reconcile_verified_identity: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      save_company_policy: {
        Args: {
          _action: string
          _company_id: string
          _content: string
          _kind: string
          _summary: string
        }
        Returns: {
          change_summary: string
          changed_by: string
          changed_by_email: string
          changed_by_name: string
          company_id: string
          created_at: string
          id: string
          new_content: string
          policy_type: string
          previous_content: string
          version_number: number
        }[]
        SetofOptions: {
          from: "*"
          to: "policy_versions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      save_job_application: { Args: { _record: Json }; Returns: string }
    }
    Enums: {
      app_role: "system_admin" | "hr_admin" | "hiring_manager" | "viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["system_admin", "hr_admin", "hiring_manager", "viewer"],
    },
  },
} as const
