// Generated from the Supabase project schema (Supabase MCP generate_typescript_types). Regenerate after migrations.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_connections: {
        Row: { checked_at: string | null; created_at: string; key_ciphertext: string; key_hint: string | null; last_error: string | null; model: string | null; position: number; provider: string; status: string; user_id: string }
        Insert: { checked_at?: string | null; created_at?: string; key_ciphertext: string; key_hint?: string | null; last_error?: string | null; model?: string | null; position?: number; provider: string; status?: string; user_id?: string }
        Update: { checked_at?: string | null; created_at?: string; key_ciphertext?: string; key_hint?: string | null; last_error?: string | null; model?: string | null; position?: number; provider?: string; status?: string; user_id?: string }
        Relationships: []
      }
      feedback: {
        Row: { id: string; user_id: string; message: string; created_at: string }
        Insert: { id?: string; user_id?: string; message: string; created_at?: string }
        Update: { id?: string; user_id?: string; message?: string; created_at?: string }
        Relationships: []
      }
      item_links: {
        Row: { created_at: string; source_id: string; target_id: string }
        Insert: { created_at?: string; source_id: string; target_id: string }
        Update: { created_at?: string; source_id?: string; target_id?: string }
        Relationships: [
          { foreignKeyName: "item_links_source_id_fkey"; columns: ["source_id"]; isOneToOne: false; referencedRelation: "items"; referencedColumns: ["id"] },
          { foreignKeyName: "item_links_target_id_fkey"; columns: ["target_id"]; isOneToOne: false; referencedRelation: "items"; referencedColumns: ["id"] },
        ]
      }
      item_tags: {
        Row: { item_id: string; position: number; tag_id: string }
        Insert: { item_id: string; position?: number; tag_id: string }
        Update: { item_id?: string; position?: number; tag_id?: string }
        Relationships: [
          { foreignKeyName: "item_tags_item_id_fkey"; columns: ["item_id"]; isOneToOne: false; referencedRelation: "items"; referencedColumns: ["id"] },
          { foreignKeyName: "item_tags_tag_id_fkey"; columns: ["tag_id"]; isOneToOne: false; referencedRelation: "tags"; referencedColumns: ["id"] },
        ]
      }
      items: {
        Row: {
          created_at: string
          description: string | null
          checked_at: string | null
          favicon_url: string | null
          favorite: boolean
          health: string
          id: string
          needs_tag: boolean
          note: string | null
          site_name: string | null
          thumb_path: string | null
          title: string | null
          url: string
          url_normalized: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          checked_at?: string | null
          favicon_url?: string | null
          favorite?: boolean
          health?: string
          id?: string
          needs_tag?: boolean
          note?: string | null
          site_name?: string | null
          thumb_path?: string | null
          title?: string | null
          url: string
          url_normalized: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          checked_at?: string | null
          favicon_url?: string | null
          favorite?: boolean
          health?: string
          id?: string
          needs_tag?: boolean
          note?: string | null
          site_name?: string | null
          thumb_path?: string | null
          title?: string | null
          url?: string
          url_normalized?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: { avatar: string | null; created_at: string; display_name: string | null; id: string; interests: string[]; onboarded_at: string | null; share_prompted_at: string | null }
        Insert: { avatar?: string | null; created_at?: string; display_name?: string | null; id?: string; interests?: string[]; onboarded_at?: string | null; share_prompted_at?: string | null }
        Update: { avatar?: string | null; created_at?: string; display_name?: string | null; id?: string; interests?: string[]; onboarded_at?: string | null; share_prompted_at?: string | null }
        Relationships: []
      }
      tag_aliases: {
        Row: { alias: string; created_at: string; tag_id: string; user_id: string }
        Insert: { alias: string; created_at?: string; tag_id: string; user_id?: string }
        Update: { alias?: string; created_at?: string; tag_id?: string; user_id?: string }
        Relationships: [{ foreignKeyName: "tag_aliases_tag_id_fkey"; columns: ["tag_id"]; isOneToOne: false; referencedRelation: "tags"; referencedColumns: ["id"] }]
      }
      tag_suggestions: {
        Row: { created_at: string; final: string[] | null; item_id: string; model: string | null; suggested: string[] }
        Insert: { created_at?: string; final?: string[] | null; item_id: string; model?: string | null; suggested: string[] }
        Update: { created_at?: string; final?: string[] | null; item_id?: string; model?: string | null; suggested?: string[] }
        Relationships: []
      }
      tags: {
        Row: { color: string | null; created_at: string; id: string; path: string; user_id: string }
        Insert: { color?: string | null; created_at?: string; id?: string; path: string; user_id?: string }
        Update: { color?: string | null; created_at?: string; id?: string; path?: string; user_id?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      merge_tag: { Args: { p_from: string; p_into: string }; Returns: undefined }
      rename_tag: { Args: { p_from: string; p_to: string }; Returns: undefined }
      take_shared_ai: { Args: { p_limit: number }; Returns: boolean }
      shared_ai_used: { Args: Record<string, never>; Returns: number }
      hit_rate_limit: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: boolean }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
