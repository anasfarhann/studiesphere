/*
 * Hand-written to match supabase/migrations/0001_init.sql … 0007_profile_details.sql (checked against the live project's
 * generated types) and 0003_save_elements.sql and 0004_client_stamped_deletes.sql, in the shape of
 * `supabase gen types typescript`. Regenerate once the Supabase project exists:
 *   pnpm exec supabase gen types typescript --project-id <ref> > src/lib/supabase/types.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          plan: string;
          created_at: string;
          birth_date: string | null;
          role: string | null;
          school: string | null;
          level: string | null;
          subjects: string[];
          heard_from: string | null;
          marketing_opt_in: boolean;
          terms_accepted_at: string | null;
          terms_version: string | null;
          onboarded_at: string | null;
          is_admin: boolean;
          last_seen_at: string | null;
          pro_until: string | null;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          plan?: string;
          created_at?: string;
          birth_date?: string | null;
          role?: string | null;
          school?: string | null;
          level?: string | null;
          subjects?: string[];
          heard_from?: string | null;
          marketing_opt_in?: boolean;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          onboarded_at?: string | null;
          is_admin?: boolean;
          last_seen_at?: string | null;
          pro_until?: string | null;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          plan?: string;
          created_at?: string;
          birth_date?: string | null;
          role?: string | null;
          school?: string | null;
          level?: string | null;
          subjects?: string[];
          heard_from?: string | null;
          marketing_opt_in?: boolean;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          onboarded_at?: string | null;
          is_admin?: boolean;
          last_seen_at?: string | null;
          pro_until?: string | null;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          color: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          color: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          color?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      notebooks: {
        Row: {
          id: string;
          owner_id: string;
          subject_id: string;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          subject_id: string;
          title: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          subject_id?: string;
          title?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notebooks_subject_id_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      pages: {
        Row: {
          id: string;
          owner_id: string;
          notebook_id: string;
          title: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          notebook_id: string;
          title?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          notebook_id?: string;
          title?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pages_notebook_id_fkey";
            columns: ["notebook_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "notebooks";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      canvas_elements: {
        Row: {
          id: string;
          owner_id: string;
          page_id: string;
          type: string;
          data: Json;
          z: number;
          deleted: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          page_id: string;
          type: string;
          data: Json;
          z: number;
          deleted?: boolean;
          updated_at: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          page_id?: string;
          type?: string;
          data?: Json;
          z?: number;
          deleted?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "canvas_elements_page_id_fkey";
            columns: ["page_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      page_shares: {
        Row: { page_id: string; owner_id: string; token: string; created_at: string };
        Insert: { page_id: string; owner_id: string; token?: string; created_at?: string };
        Update: { page_id?: string; owner_id?: string; token?: string; created_at?: string };
        Relationships: [];
      };
      item_shares: {
        Row: { kind: "timetable" | "deck" | "quiz_deck"; item_id: string; owner_id: string; token: string; created_at: string };
        Insert: { kind: "timetable" | "deck" | "quiz_deck"; item_id: string; owner_id: string; token?: string; created_at?: string };
        Update: { kind?: "timetable" | "deck" | "quiz_deck"; item_id?: string; owner_id?: string; token?: string; created_at?: string };
        Relationships: [];
      };
      item_members: {
        Row: { kind: "timetable" | "deck" | "quiz_deck"; item_id: string; user_id: string; role: "viewer" | "editor"; joined_at: string };
        Insert: { kind: "timetable" | "deck" | "quiz_deck"; item_id: string; user_id: string; role?: "viewer" | "editor"; joined_at?: string };
        Update: { kind?: "timetable" | "deck" | "quiz_deck"; item_id?: string; user_id?: string; role?: "viewer" | "editor"; joined_at?: string };
        Relationships: [];
      };
      page_members: {
        Row: { page_id: string; user_id: string; role: "viewer" | "editor"; joined_at: string };
        Insert: { page_id: string; user_id: string; role?: "viewer" | "editor"; joined_at?: string };
        Update: { page_id?: string; user_id?: string; role?: "viewer" | "editor"; joined_at?: string };
        Relationships: [];
      };
      page_snapshots: {
        Row: {
          id: string;
          owner_id: string;
          page_id: string;
          elements: Json;
          element_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          page_id: string;
          elements: Json;
          element_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          page_id?: string;
          elements?: Json;
          element_count?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "page_snapshots_page_id_fkey";
            columns: ["page_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      timetable_entries: {
        Row: {
          id: string;
          owner_id: string;
          subject_id: string | null;
          title: string;
          weekday: number;
          on_date: string | null;
          starts_at: string;
          ends_at: string;
          location: string | null;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          subject_id?: string | null;
          title: string;
          weekday: number;
          on_date?: string | null;
          starts_at: string;
          ends_at: string;
          location?: string | null;
          color?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          subject_id?: string | null;
          title?: string;
          weekday?: number;
          on_date?: string | null;
          starts_at?: string;
          ends_at?: string;
          location?: string | null;
          color?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      quiz_decks: {
        Row: { id: string; owner_id: string; title: string; created_at: string; updated_at: string };
        Insert: { id?: string; owner_id?: string; title: string; created_at?: string; updated_at?: string };
        Update: { id?: string; owner_id?: string; title?: string; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      quiz_deck_questions: {
        Row: {
          id: string;
          deck_id: string;
          owner_id: string;
          prompt: string;
          options: string[];
          correct: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          deck_id: string;
          owner_id?: string;
          prompt: string;
          options: string[];
          correct: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          deck_id?: string;
          owner_id?: string;
          prompt?: string;
          options?: string[];
          correct?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      decks: {
        Row: {
          id: string;
          owner_id: string;
          subject_id: string | null;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          subject_id?: string | null;
          title: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          subject_id?: string | null;
          title?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cards: {
        Row: {
          id: string;
          owner_id: string;
          deck_id: string;
          front: string;
          back: string;
          due_at: string;
          interval_days: number;
          ease: number;
          reps: number;
          lapses: number;
          last_reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          deck_id: string;
          front: string;
          back: string;
          due_at?: string;
          interval_days?: number;
          ease?: number;
          reps?: number;
          lapses?: number;
          last_reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          deck_id?: string;
          front?: string;
          back?: string;
          due_at?: string;
          interval_days?: number;
          ease?: number;
          reps?: number;
          lapses?: number;
          last_reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      quiz_rooms: {
        Row: {
          id: string;
          host_id: string;
          code: string;
          title: string;
          status: string;
          current_index: number;
          question_count: number;
          seconds_per_question: number;
          question_started_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          host_id?: string;
          code: string;
          title: string;
          status?: string;
          current_index?: number;
          question_count: number;
          seconds_per_question?: number;
          question_started_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          host_id?: string;
          code?: string;
          title?: string;
          status?: string;
          current_index?: number;
          question_count?: number;
          seconds_per_question?: number;
          question_started_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      quiz_questions: {
        Row: {
          room_id: string;
          idx: number;
          prompt: string;
          choices: Json;
        };
        Insert: {
          room_id: string;
          idx: number;
          prompt: string;
          choices: Json;
        };
        Update: {
          room_id?: string;
          idx?: number;
          prompt?: string;
          choices?: Json;
        };
        Relationships: [];
      };
      quiz_keys: {
        Row: {
          room_id: string;
          idx: number;
          correct: number;
        };
        Insert: {
          room_id: string;
          idx: number;
          correct: number;
        };
        Update: {
          room_id?: string;
          idx?: number;
          correct?: number;
        };
        Relationships: [];
      };
      quiz_players: {
        Row: {
          room_id: string;
          user_id: string;
          display_name: string;
          score: number;
          joined_at: string;
        };
        Insert: {
          room_id: string;
          user_id?: string;
          display_name: string;
          score?: number;
          joined_at?: string;
        };
        Update: {
          room_id?: string;
          user_id?: string;
          display_name?: string;
          score?: number;
          joined_at?: string;
        };
        Relationships: [];
      };
      quiz_answers: {
        Row: {
          room_id: string;
          idx: number;
          user_id: string;
          choice: number;
          is_correct: boolean;
          points: number;
          answered_at: string;
        };
        Insert: {
          room_id: string;
          idx: number;
          user_id: string;
          choice: number;
          is_correct: boolean;
          points?: number;
          answered_at?: string;
        };
        Update: {
          room_id?: string;
          idx?: number;
          user_id?: string;
          choice?: number;
          is_correct?: boolean;
          points?: number;
          answered_at?: string;
        };
        Relationships: [];
      };
      pro_payments: {
        Row: {
          id: string;
          user_id: string;
          chip_purchase_id: string | null;
          amount_cents: number;
          currency: string;
          status: "created" | "paid" | "failed";
          created_at: string;
          paid_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          chip_purchase_id?: string | null;
          amount_cents: number;
          currency?: string;
          status?: "created" | "paid" | "failed";
          created_at?: string;
          paid_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          chip_purchase_id?: string | null;
          amount_cents?: number;
          currency?: string;
          status?: "created" | "paid" | "failed";
          created_at?: string;
          paid_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      share_page: { Args: { p_page: string }; Returns: string };
      reset_page_share: { Args: { p_page: string }; Returns: string };
      join_shared_page: { Args: { p_token: string }; Returns: string };
      page_people: {
        Args: { p_page: string };
        Returns: { user_id: string; display_name: string | null; role: "owner" | "viewer" | "editor"; is_owner: boolean }[];
      };
      shared_with_me: {
        Args: Record<PropertyKey, never>;
        Returns: { page_id: string; title: string; owner_name: string | null; role: "viewer" | "editor"; updated_at: string }[];
      };
      touch_shared_page: { Args: { p_page: string }; Returns: undefined };
      share_item: { Args: { p_kind: "timetable" | "deck" | "quiz_deck"; p_item: string }; Returns: string };
      reset_item_share: { Args: { p_kind: "timetable" | "deck" | "quiz_deck"; p_item: string }; Returns: string };
      join_shared_item: { Args: { p_token: string }; Returns: { kind: "timetable" | "deck" | "quiz_deck"; item_id: string }[] };
      item_role: { Args: { p_kind: "timetable" | "deck" | "quiz_deck"; p_item: string }; Returns: "owner" | "viewer" | "editor" | null };
      item_people: {
        Args: { p_kind: "timetable" | "deck" | "quiz_deck"; p_item: string };
        Returns: { user_id: string; display_name: string | null; role: "owner" | "viewer" | "editor"; is_owner: boolean }[];
      };
      items_shared_with_me: {
        Args: Record<PropertyKey, never>;
        Returns: {
          kind: "timetable" | "deck" | "quiz_deck";
          item_id: string;
          title: string | null;
          owner_id: string;
          owner_name: string | null;
          role: "viewer" | "editor";
          joined_at: string;
        }[];
      };
      admin_list_users: {
        Args: {
          p_search?: string | null;
          p_role?: string | null;
          p_plan?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          email: string;
          display_name: string | null;
          role: string | null;
          plan: string;
          created_at: string;
          last_seen_at: string | null;
          storage_bytes: number;
          total_count: number;
        }[];
      };
      my_plan: {
        Args: Record<PropertyKey, never>;
        Returns: {
          is_pro: boolean;
          plan: string;
          pro_until: string | null;
          pages: number;
          decks: number;
          quiz_decks: number;
          storage_bytes: number;
          storage_limit: number;
        }[];
      };
      redeem_promo_code: { Args: { p_code: string }; Returns: string };
      mark_pro_paid: { Args: { p_payment: string; p_chip_purchase: string; p_amount_cents: number }; Returns: boolean };
      admin_create_promo_codes: { Args: { p_count: number; p_months: number; p_note?: string | null }; Returns: string[] };
      admin_list_promo_codes: {
        Args: { p_limit?: number };
        Returns: {
          code: string;
          months: number;
          note: string | null;
          created_at: string;
          redeemed_at: string | null;
          redeemed_by_name: string | null;
          redeemed_by_email: string | null;
        }[];
      };
      admin_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          total_users: number;
          new_this_week: number;
          active_this_week: number;
          paying_users: number;
        }[];
      };
      complete_my_details: {
        Args: {
          p_birth_date: string;
          p_role: string;
          p_accept_terms: boolean;
          p_terms_version: string;
        };
        Returns: undefined;
      };
      touch_last_seen: { Args: Record<PropertyKey, never>; Returns: undefined };
      create_quiz_room_from_deck: {
        Args: { p_deck: string; p_seconds?: number; p_count?: number };
        Returns: { room_id: string; room_code: string }[];
      };
      create_quiz_room: {
        Args: { p_deck: string; p_seconds?: number; p_count?: number };
        Returns: { room_id: string; room_code: string }[];
      };
      join_quiz_room: {
        Args: { p_code: string; p_name: string };
        Returns: string;
      };
      quiz_next: { Args: { p_room: string }; Returns: undefined };
      quiz_reveal: { Args: { p_room: string }; Returns: undefined };
      quiz_finish: { Args: { p_room: string }; Returns: undefined };
      quiz_answer: {
        Args: { p_room: string; p_choice: number };
        Returns: boolean;
      };
      quiz_is_member: { Args: { p_room: string }; Returns: boolean };
      quiz_can_see: { Args: { p_room: string; p_idx: number; p_after_reveal: boolean }; Returns: boolean };
      create_snapshot: {
        Args: { p_page: string; p_elements?: Json };
        Returns: undefined;
      };
      save_elements: {
        Args: { p_page: string; p_rows: Json; p_deleted: Json };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
