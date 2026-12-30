export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      organizations: {
        Row: {
          created_at: string | null;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      org_settings: {
        Row: {
          google_urls: Json;
          id: number;
          settings: Json;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          google_urls?: Json;
          id?: number;
          settings?: Json;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          google_urls?: Json;
          id?: number;
          settings?: Json;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          app_role: string;
          created_at: string | null;
          display_name: string | null;
          id: string;
          organization_id: string | null;
        };
        Insert: {
          app_role?: string;
          created_at?: string | null;
          display_name?: string | null;
          id: string;
          organization_id?: string | null;
        };
        Update: {
          app_role?: string;
          created_at?: string | null;
          display_name?: string | null;
          id?: string;
          organization_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          architect: string | null;
          contractor: string | null;
          created_at: string | null;
          created_by: string | null;
          data: Json | null;
          id: string;
          is_exterior: boolean;
          lat: number | null;
          lng: number | null;
          job_address: string | null;
          job_address2: string | null;
          job_name: string;
          job_number: string;
          job_number_key: string;
          muster_point: string;
          nearest_hospital: string;
          occupational_clinic: string;
          organization_id: string | null;
          owner: string | null;
          site_address_override: string;
          emergency_contacts: Json;
          exterior_start: string | null;
          exterior_end: string | null;
          updated_at: string | null;
          updated_by: string | null;
        };
        Insert: {
          architect?: string | null;
          contractor?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          data?: Json | null;
          id?: string;
          is_exterior?: boolean;
          lat?: number | null;
          lng?: number | null;
          job_address?: string | null;
          job_address2?: string | null;
          job_name?: string;
          job_number: string;
          muster_point?: string;
          nearest_hospital?: string;
          occupational_clinic?: string;
          organization_id?: string | null;
          owner?: string | null;
          site_address_override?: string;
          emergency_contacts?: Json;
          exterior_start?: string | null;
          exterior_end?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
        };
        Update: {
          architect?: string | null;
          contractor?: string | null;
          created_at?: string | null;
          created_by?: string | null;
          data?: Json | null;
          id?: string;
          is_exterior?: boolean;
          lat?: number | null;
          lng?: number | null;
          job_address?: string | null;
          job_address2?: string | null;
          job_name?: string;
          job_number?: string;
          muster_point?: string;
          nearest_hospital?: string;
          occupational_clinic?: string;
          organization_id?: string | null;
          owner?: string | null;
          site_address_override?: string;
          emergency_contacts?: Json;
          exterior_start?: string | null;
          exterior_end?: string | null;
          updated_at?: string | null;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "projects_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      job_weather: {
        Row: {
          alert_text: string | null;
          condition_now: string | null;
          daily: Json;
          fetched_at: string;
          hourly_times: Json | null;
          next_rain_at: string | null;
          precip_prob_next_hours: Json;
          project_id: string;
          raining_now: boolean;
          source: string;
          temp_now: number | null;
          wind_dir: string | null;
          wind_mph: number | null;
        };
        Insert: {
          alert_text?: string | null;
          condition_now?: string | null;
          daily: Json;
          fetched_at: string;
          hourly_times?: Json | null;
          next_rain_at?: string | null;
          precip_prob_next_hours: Json;
          project_id: string;
          raining_now: boolean;
          source: string;
          temp_now?: number | null;
          wind_dir?: string | null;
          wind_mph?: number | null;
        };
        Update: {
          alert_text?: string | null;
          condition_now?: string | null;
          daily?: Json;
          fetched_at?: string;
          hourly_times?: Json | null;
          next_rain_at?: string | null;
          precip_prob_next_hours?: Json;
          project_id?: string;
          raining_now?: boolean;
          source?: string;
          temp_now?: number | null;
          wind_dir?: string | null;
          wind_mph?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_weather_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_activity: {
        Row: {
          action: string;
          created_at: string;
          id: string;
          project_id: string;
          summary: string;
          user_id: string | null;
          user_name: string;
        };
        Insert: {
          action: string;
          created_at?: string;
          id?: string;
          project_id: string;
          summary?: string;
          user_id?: string | null;
          user_name?: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: string;
          project_id?: string;
          summary?: string;
          user_id?: string | null;
          user_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_activity_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      rfis: {
        Row: {
          created_at: string | null;
          created_by: string | null;
          data: Json | null;
          id: string;
          project_id: string | null;
          question: string | null;
          rfi_number: string | null;
          status: string | null;
          subject: string | null;
          updated_at: string | null;
        };
        Insert: {
          created_at?: string | null;
          created_by?: string | null;
          data?: Json | null;
          id?: string;
          project_id?: string | null;
          question?: string | null;
          rfi_number?: string | null;
          status?: string | null;
          subject?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          created_by?: string | null;
          data?: Json | null;
          id?: string;
          project_id?: string | null;
          question?: string | null;
          rfi_number?: string | null;
          status?: string | null;
          subject?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "rfis_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      user_settings: {
        Row: {
          settings: Json | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          settings?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          settings?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      submittals: {
        Row: {
          id: string;
          project_id: string;
          line_number: string;
          description: string;
          spec_section: string;
          submittal_type: string;
          scope: string;
          status: string;
          result_code: string;
          data: Json | null;
          created_by: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          line_number?: string;
          description?: string;
          spec_section?: string;
          submittal_type?: string;
          scope?: string;
          status?: string;
          result_code?: string;
          data?: Json | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          line_number?: string;
          description?: string;
          spec_section?: string;
          submittal_type?: string;
          scope?: string;
          status?: string;
          result_code?: string;
          data?: Json | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "submittals_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      work_orders: {
        Row: {
          id: string;
          project_id: string;
          ewo_number: string;
          ewo_date: string;
          total_amount: number;
          material_cost: number;
          labor_cost: number;
          delivered: boolean;
          status: string;
          data: Json | null;
          created_by: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          ewo_number?: string;
          ewo_date?: string;
          total_amount?: number;
          material_cost?: number;
          labor_cost?: number;
          delivered?: boolean;
          status?: string;
          data?: Json | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          ewo_number?: string;
          ewo_date?: string;
          total_amount?: number;
          material_cost?: number;
          labor_cost?: number;
          delivered?: boolean;
          status?: string;
          data?: Json | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "work_orders_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      aha_library: {
        Row: {
          id: string;
          slug: string;
          name: string;
          scope: string;
          csi: string;
          archived: boolean;
          considerations: Json;
          equipment_rows: Json;
          competent_persons: Json;
          steps: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          scope: string;
          csi?: string;
          archived?: boolean;
          considerations?: Json;
          equipment_rows?: Json;
          competent_persons?: Json;
          steps?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          scope?: string;
          csi?: string;
          archived?: boolean;
          considerations?: Json;
          equipment_rows?: Json;
          competent_persons?: Json;
          steps?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_ahas: {
        Row: {
          id: string;
          project_id: string;
          library_ids: string[];
          seq: number;
          name: string;
          scope: string;
          csi: string;
          status: string;
          competent_person: string;
          considerations: Json;
          equipment_rows: Json;
          competent_persons: Json;
          project_manager: string;
          superintendent: string;
          foreman: string;
          reviewed_by: string;
          notes: string;
          review_log: Json;
          products: Json;
          extra_ppe: string[];
          steps: Json;
          options: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          library_ids?: string[];
          seq: number;
          name?: string;
          scope: string;
          csi?: string;
          status?: string;
          competent_person?: string;
          considerations?: Json;
          equipment_rows?: Json;
          competent_persons?: Json;
          project_manager?: string;
          superintendent?: string;
          foreman?: string;
          reviewed_by?: string;
          notes?: string;
          review_log?: Json;
          products?: Json;
          extra_ppe?: string[];
          steps?: Json;
          options?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          library_ids?: string[];
          seq?: number;
          name?: string;
          scope?: string;
          csi?: string;
          status?: string;
          competent_person?: string;
          considerations?: Json;
          equipment_rows?: Json;
          competent_persons?: Json;
          project_manager?: string;
          superintendent?: string;
          foreman?: string;
          reviewed_by?: string;
          notes?: string;
          review_log?: Json;
          products?: Json;
          extra_ppe?: string[];
          steps?: Json;
          options?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_ahas_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      paint_meetings: {
        Row: {
          id: string;
          title: string;
          meeting_on: string | null;
          content: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          locked: boolean;
        };
        Insert: {
          id?: string;
          title?: string;
          meeting_on?: string | null;
          content?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          locked?: boolean;
        };
        Update: {
          id?: string;
          title?: string;
          meeting_on?: string | null;
          content?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          locked?: boolean;
        };
        Relationships: [];
      };
      project_notes: {
        Row: {
          id: string;
          project_id: string;
          body: string;
          type: string;
          status: string;
          follow_up_date: string | null;
          waiting_on: string | null;
          completed_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          updated_by: string | null;
          updated_by_name: string | null;
          cor: boolean;
          email_message_id: string | null;
          deferred_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          body: string;
          type?: string;
          status?: string;
          follow_up_date?: string | null;
          waiting_on?: string | null;
          completed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          updated_by?: string | null;
          updated_by_name?: string | null;
          cor?: boolean;
          email_message_id?: string | null;
          deferred_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          body?: string;
          type?: string;
          status?: string;
          follow_up_date?: string | null;
          waiting_on?: string | null;
          completed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          updated_by?: string | null;
          updated_by_name?: string | null;
          cor?: boolean;
          email_message_id?: string | null;
          deferred_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_notes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      change_order_requests: {
        Row: {
          id: string;
          project_id: string;
          sequence: number;
          cor_number: string;
          description: string;
          area: string;
          amount_requested: number | null;
          hours: number | null;
          date_sent: string | null;
          where_it_sits: string;
          outcome: string | null;
          co_number: string;
          approved_amount: number | null;
          approval_date: string | null;
          stop_cleared_at: string | null;
          is_tag: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          sequence: number;
          cor_number: string;
          description?: string;
          area?: string;
          amount_requested?: number | null;
          hours?: number | null;
          date_sent?: string | null;
          where_it_sits?: string;
          outcome?: string | null;
          co_number?: string;
          approved_amount?: number | null;
          approval_date?: string | null;
          stop_cleared_at?: string | null;
          is_tag?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          sequence?: number;
          cor_number?: string;
          description?: string;
          area?: string;
          amount_requested?: number | null;
          hours?: number | null;
          date_sent?: string | null;
          where_it_sits?: string;
          outcome?: string | null;
          co_number?: string;
          approved_amount?: number | null;
          approval_date?: string | null;
          stop_cleared_at?: string | null;
          is_tag?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "change_order_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      product_sheet_library: {
        Row: {
          id: string;
          kind: string;
          manufacturer: string;
          product: string;
          finish_type: string;
          filename: string;
          storage_path: string;
          content_hash: string;
          created_at: string;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          kind: string;
          manufacturer?: string;
          product?: string;
          finish_type?: string;
          filename?: string;
          storage_path: string;
          content_hash: string;
          created_at?: string;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          kind?: string;
          manufacturer?: string;
          product?: string;
          finish_type?: string;
          filename?: string;
          storage_path?: string;
          content_hash?: string;
          created_at?: string;
          created_by?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
