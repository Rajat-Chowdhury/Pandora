// Started from generated types; edit by hand to match db/migrations.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      workspace_messages: {
        Row: {user_id:string;visits:number;visit_started_at:string|null;last_seen_at:string|null;last_prompt_at:string|null;last_prompt_kind:string|null;share_next_at:string|null;share_done_at:string|null}
        Insert: {user_id:string;visits?:number;visit_started_at?:string|null;last_seen_at?:string|null;last_prompt_at?:string|null;last_prompt_kind?:string|null;share_next_at?:string|null;share_done_at?:string|null}
        Update: {user_id?:string;visits?:number;visit_started_at?:string|null;last_seen_at?:string|null;last_prompt_at?:string|null;last_prompt_kind?:string|null;share_next_at?:string|null;share_done_at?:string|null}
        Relationships: []
      }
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
      discovery_preferences: {
        Row: { user_id: string; enabled: boolean; enabled_at: string }
        Insert: { user_id?: string; enabled?: boolean; enabled_at?: string }
        Update: { enabled?: boolean; enabled_at?: string }
        Relationships: []
      }
      popular_resources: {
        Row: { url_key: string; url: string; title: string; description: string; image: string | null; site_name: string; tags: string[]; status: string; review_note: string; reviewed_at: string | null }
        Insert: { url_key: string; url: string; title?: string; description?: string; image?: string | null; site_name?: string; tags?: string[]; status?: string; review_note?: string; reviewed_at?: string | null }
        Update: { title?: string; description?: string; image?: string | null; site_name?: string; tags?: string[]; status?: string; review_note?: string; reviewed_at?: string | null }
        Relationships: []
      }
      popular_monthly: {
        Row: { month: string; url_key: string; unique_savers: number; favourites: number; score: number; featured: boolean }
        Insert: { month: string; url_key: string; unique_savers: number; favourites: number; featured?: boolean }
        Update: { featured?: boolean }
        Relationships: []
      }
      items: {
        Row: {
          save_source: string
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
          visual: string | null
          colors: string[] | null
        }
        Insert: {
          save_source?: string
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
          visual?: string | null
          colors?: string[] | null
        }
        Update: {
          save_source?: string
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
          visual?: string | null
          colors?: string[] | null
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
      workspace_message: { Args: { p_event: string; p_kind?: string }; Returns: { visits: number; created_at: string; visit_started_at: string | null; last_prompt_at: string | null; last_prompt_kind: string | null; share_next_at: string | null; share_done_at: string | null; claimed: boolean }[] }
      workspace_revision: {Args:Record<string,never>;Returns:string}
      replay_resource_edit: {Args:{p_id:string;p_item:string;p_field:string;p_value:Json;p_at:string;p_roots?:Json};Returns:string}
      get_search_cache: { Args: {p_key:string}; Returns: Json|null }
      put_search_cache: { Args: {p_user:string;p_key:string;p_result:Json}; Returns:undefined }
      set_discovery_preference: { Args: { p_enabled: boolean }; Returns: undefined }
      prepare_popular_month: { Args: { p_month: string }; Returns: undefined }
      publish_popular_month: { Args: { p_month: string }; Returns: undefined }
      get_published_popular: { Args: Record<string, never>; Returns: { url: string; title: string; description: string; image: string | null; site_name: string; tags: string[] }[] }
      merge_tag: { Args: { p_from: string; p_into: string }; Returns: undefined }
      rename_tag: { Args: { p_from: string; p_to: string }; Returns: undefined }
      take_shared_ai: { Args: { p_limit: number }; Returns: boolean }
      reserve_shared_ai: { Args: { p_user_id: string }; Returns: string | null }
      finish_shared_ai: { Args: { p_reservation: string; p_success: boolean }; Returns: boolean }
      shared_ai_used: { Args: Record<string, never>; Returns: number }
      hit_rate_limit: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: boolean }
      check_rate_limit: { Args: { p_operation: string }; Returns: boolean }
      save_capacity: { Args: Record<string, never>; Returns: string }
      record_thumb: { Args: { p_path: string }; Returns: undefined }
      remove_thumbs: { Args: { p_paths: string[] }; Returns: string[] }
      begin_ai_work: { Args: { p_user_id: string }; Returns: string | null }
      end_ai_work: { Args: { p_id: string }; Returns: undefined }
      replace_item_tags: { Args: { p_item_id: string; p_tag_ids: string[] }; Returns: undefined }
      replace_operation_tags: { Args:{p_item_id:string;p_tag_ids:string[];p_operation:string};Returns:undefined }
      begin_workspace_operation: { Args:{p_user:string;p_id:string;p_kind:string};Returns:string }
      cancel_workspace_operation: { Args:{p_user:string;p_id:string;p_kind:string};Returns:{state:string;charged:boolean}[] }
      workspace_operation_state: { Args:{p_user:string;p_id:string};Returns:string|null }
      finish_workspace_operation: { Args:{p_user:string;p_id:string;p_failed:boolean};Returns:undefined }
      reserve_operation_ai: { Args:{p_user:string;p_operation:string};Returns:string|null }
      insert_operation_item: { Args:{p_user:string;p_operation:string;p_item:Json};Returns:string }
      workspace_operation_status: {Args:{p_ids:string[]};Returns:{id:string;kind:string;status:string;charged:boolean}[]}
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
