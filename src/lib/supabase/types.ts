/*
 * Hand-written to match supabase/migrations/0001_init.sql … 0006_study_tools.sql (checked against the live project's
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
        };
        Insert: {
          id: string;
          display_name?: string | null;
          plan?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          plan?: string;
          created_at?: string;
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
          starts_at?: string;
          ends_at?: string;
          location?: string | null;
          color?: string;
          created_at?: string;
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
    };
    Views: { [_ in never]: never };
    Functions: {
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
        Args: { p_page: string; p_elements: Json };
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
