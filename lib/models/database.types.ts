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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      analytics_engagement_batches: {
        Row: {
          batch_id: string
          processed_at: string
          session_id: string
        }
        Insert: {
          batch_id: string
          processed_at?: string
          session_id: string
        }
        Update: {
          batch_id?: string
          processed_at?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_engagement_batches_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "analytics_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_section_engagement: {
        Row: {
          first_seen_at: string
          id: string
          last_seen_at: string
          max_visibility: number
          section_key: string
          session_id: string
          view_count: number
          visible_ms: number
        }
        Insert: {
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          max_visibility?: number
          section_key: string
          session_id: string
          view_count?: number
          visible_ms?: number
        }
        Update: {
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          max_visibility?: number
          section_key?: string
          session_id?: string
          view_count?: number
          visible_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "analytics_section_engagement_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "analytics_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_sessions: {
        Row: {
          id: string
          last_seen_at: string
          started_at: string
          visitor_id: string
        }
        Insert: {
          id?: string
          last_seen_at?: string
          started_at?: string
          visitor_id: string
        }
        Update: {
          id?: string
          last_seen_at?: string
          started_at?: string
          visitor_id?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_path: string | null
          is_published: boolean
          issuer: string
          label: string | null
          title: string
          updated_at: string
          verify_url: string | null
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_path?: string | null
          is_published?: boolean
          issuer: string
          label?: string | null
          title: string
          updated_at?: string
          verify_url?: string | null
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_path?: string | null
          is_published?: boolean
          issuer?: string
          label?: string | null
          title?: string
          updated_at?: string
          verify_url?: string | null
        }
        Relationships: []
      }
      certificates: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_published: boolean
          issuer: string
          pdf_path: string | null
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_published?: boolean
          issuer: string
          pdf_path?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_published?: boolean
          issuer?: string
          pdf_path?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_bans: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          ip_hash: string
          reason: string
          revoked_at: string | null
          source_message_id: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          ip_hash: string
          reason: string
          revoked_at?: string | null
          source_message_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          ip_hash?: string
          reason?: string
          revoked_at?: string | null
          source_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_bans_source_message_id_fkey"
            columns: ["source_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      experiences: {
        Row: {
          created_at: string
          date_label: string
          description: string
          display_order: number
          id: string
          is_published: boolean
          status: string
          subtitle: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_label: string
          description: string
          display_order?: number
          id?: string
          is_published?: boolean
          status?: string
          subtitle: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_label?: string
          description?: string
          display_order?: number
          id?: string
          is_published?: boolean
          status?: string
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          archived_at: string | null
          id: string
          is_archived: boolean
          is_read: boolean
          is_starred: boolean
          message: string
          read_at: string | null
          received_at: string
          security_reason: string | null
          security_status: string
          sender_email: string
          sender_name: string
          source_ip_hash: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          is_starred?: boolean
          message: string
          read_at?: string | null
          received_at?: string
          security_reason?: string | null
          security_status?: string
          sender_email: string
          sender_name: string
          source_ip_hash?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          is_starred?: boolean
          message?: string
          read_at?: string | null
          received_at?: string
          security_reason?: string | null
          security_status?: string
          sender_email?: string
          sender_name?: string
          source_ip_hash?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          category: string
          created_at: string
          description: string
          display_order: number
          github_url: string | null
          id: string
          image_alt: string | null
          image_path: string | null
          is_published: boolean
          slug: string
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          description: string
          display_order?: number
          github_url?: string | null
          id?: string
          image_alt?: string | null
          image_path?: string | null
          is_published?: boolean
          slug: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          display_order?: number
          github_url?: string | null
          id?: string
          image_alt?: string | null
          image_path?: string | null
          is_published?: boolean
          slug?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_analytics_period_summary: {
        Args: { p_from: string; p_time_zone?: string; p_to: string }
        Returns: {
          avg_daily_sessions: number
          avg_daily_visitors: number
          sessions: number
          unique_visitors: number
        }[]
      }
      get_analytics_section_summary: {
        Args: { p_from: string; p_to: string }
        Returns: {
          avg_max_visibility: number
          avg_visible_ms: number
          reach_percentage: number
          section_key: string
          sessions_reached: number
          total_views: number
          total_visible_ms: number
          unique_visitors: number
        }[]
      }
      get_analytics_visitor_trend: {
        Args: {
          p_bucket: string
          p_from: string
          p_time_zone?: string
          p_to: string
        }
        Returns: {
          bucket_start: string
          sessions: number
          unique_visitors: number
        }[]
      }
      get_or_create_analytics_session: {
        Args: { p_inactivity_seconds?: number; p_visitor_id: string }
        Returns: {
          created: boolean
          session_id: string
        }[]
      }
      record_analytics_engagement_idempotent: {
        Args: { p_batch_id: string; p_sections: Json; p_session_id: string }
        Returns: boolean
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
