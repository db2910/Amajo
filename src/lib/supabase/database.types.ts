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
      attraction_media: {
        Row: {
          alt_override: string | null
          attraction_id: string
          caption_override: string | null
          media_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          alt_override?: string | null
          attraction_id: string
          caption_override?: string | null
          media_id: string
          position: number
        }
        Update: {
          alt_override?: string | null
          attraction_id?: string
          caption_override?: string | null
          media_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "attraction_media_attraction_id_fkey"
            columns: ["attraction_id"]
            isOneToOne: false
            referencedRelation: "attractions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attraction_media_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      attractions: {
        Row: {
          activities: string[]
          archived_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          description: string
          destination_id: string
          guidance: string[]
          id: string
          introduction: string
          location: string
          name: string
          published_at: string | null
          published_revision_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          special: string[]
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          activities?: string[]
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description: string
          destination_id: string
          guidance?: string[]
          id?: string
          introduction: string
          location: string
          name: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          special?: string[]
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          activities?: string[]
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description?: string
          destination_id?: string
          guidance?: string[]
          id?: string
          introduction?: string
          location?: string
          name?: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          special?: string[]
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "attractions_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attractions_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: NonNullable<Json>
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          assigned_to: string | null
          consent_version: string
          consented_at: string
          created_at: string
          email: string
          full_name: string
          id: string
          message: string
          phone: string | null
          reference: string
          status: Database["public"]["Enums"]["contact_status"]
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          consent_version: string
          consented_at: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          message: string
          phone?: string | null
          reference: string
          status?: Database["public"]["Enums"]["contact_status"]
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          consent_version?: string
          consented_at?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          message?: string
          phone?: string | null
          reference?: string
          status?: Database["public"]["Enums"]["contact_status"]
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_messages_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      content_blocks: {
        Row: {
          attraction_id: string | null
          block_key: string | null
          body: string
          destination_id: string | null
          id: string
          kind: string
          page_id: string | null
          paragraphs: string[]
          position: number
          service_id: string | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          attraction_id?: string | null
          block_key?: string | null
          body?: string
          destination_id?: string | null
          id?: string
          kind: string
          page_id?: string | null
          paragraphs?: string[]
          position: number
          service_id?: string | null
          title: string
          url?: string | null
        }
        Update: {
          attraction_id?: string | null
          block_key?: string | null
          body?: string
          destination_id?: string | null
          id?: string
          kind?: string
          page_id?: string | null
          paragraphs?: string[]
          position?: number
          service_id?: string | null
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_blocks_attraction_id_fkey"
            columns: ["attraction_id"]
            isOneToOne: false
            referencedRelation: "attractions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      content_revisions: {
        Row: {
          entity_id: string
          entity_type: string
          id: string
          media_ids: string[]
          payload: NonNullable<Json>
          published_at: string
          published_by: string | null
          revision_number: number
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_type: string
          id?: string
          media_ids?: string[]
          payload: NonNullable<Json>
          published_at?: string
          published_by?: string | null
          revision_number: number
        }
        Update: {
          entity_id?: string
          entity_type?: string
          id?: string
          media_ids?: string[]
          payload?: NonNullable<Json>
          published_at?: string
          published_by?: string | null
          revision_number?: number
        }
        Relationships: []
      }
      destination_experiences: {
        Row: {
          destination_id: string
          experience_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          experience_id: string
          position: number
        }
        Update: {
          destination_id?: string
          experience_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "destination_experiences_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_experiences_experience_id_fkey"
            columns: ["experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
        ]
      }
      destinations: {
        Row: {
          archived_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          eyebrow: string
          headline: string
          hero_alt: string | null
          hero_media_id: string
          id: string
          introduction: string
          name: string
          published_at: string | null
          published_revision_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          story: string[]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          eyebrow?: string
          headline: string
          hero_alt?: string | null
          hero_media_id: string
          id?: string
          introduction: string
          name: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          story?: string[]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          eyebrow?: string
          headline?: string
          hero_alt?: string | null
          hero_media_id?: string
          id?: string
          introduction?: string
          name?: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          story?: string[]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "destinations_hero_media_id_fkey"
            columns: ["hero_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destinations_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      experiences: {
        Row: {
          archived_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          description: string
          id: string
          image_alt: string | null
          image_caption: string | null
          image_media_id: string
          name: string
          published_at: string | null
          published_revision_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          image_alt?: string | null
          image_caption?: string | null
          image_media_id: string
          name: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_alt?: string | null
          image_caption?: string | null
          image_media_id?: string
          name?: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "experiences_image_media_id_fkey"
            columns: ["image_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experiences_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      faqs: {
        Row: {
          answer: string
          attraction_id: string | null
          destination_id: string | null
          id: string
          page_id: string | null
          position: number
          question: string
          service_id: string | null
          tour_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          attraction_id?: string | null
          destination_id?: string | null
          id?: string
          page_id?: string | null
          position: number
          question: string
          service_id?: string | null
          tour_id?: string | null
        }
        Update: {
          answer?: string
          attraction_id?: string | null
          destination_id?: string | null
          id?: string
          page_id?: string | null
          position?: number
          question?: string
          service_id?: string | null
          tour_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "faqs_attraction_id_fkey"
            columns: ["attraction_id"]
            isOneToOne: false
            referencedRelation: "attractions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faqs_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faqs_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faqs_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faqs_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_section_items: {
        Row: {
          destination_id: string | null
          position: number
          section_id: string
          testimonial_id: string | null
          tour_id: string | null
        }
        ComputedFields: never
        Insert: {
          destination_id?: string | null
          position: number
          section_id: string
          testimonial_id?: string | null
          tour_id?: string | null
        }
        Update: {
          destination_id?: string | null
          position?: number
          section_id?: string
          testimonial_id?: string | null
          tour_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "homepage_section_items_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homepage_section_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "homepage_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homepage_section_items_testimonial_id_fkey"
            columns: ["testimonial_id"]
            isOneToOne: false
            referencedRelation: "testimonials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homepage_section_items_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_sections: {
        Row: {
          archived_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          enabled: boolean
          heading: string | null
          id: string
          position: number
          published_at: string | null
          published_revision_id: string | null
          section_type: string
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          enabled?: boolean
          heading?: string | null
          id?: string
          position: number
          published_at?: string | null
          published_revision_id?: string | null
          section_type: string
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          enabled?: boolean
          heading?: string | null
          id?: string
          position?: number
          published_at?: string | null
          published_revision_id?: string | null
          section_type?: string
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "homepage_sections_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiry_notes: {
        Row: {
          author_id: string | null
          body: string
          contact_message_id: string | null
          created_at: string
          id: string
          quote_request_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          contact_message_id?: string | null
          created_at?: string
          id?: string
          quote_request_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          contact_message_id?: string | null
          created_at?: string
          id?: string
          quote_request_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inquiry_notes_contact_message_id_fkey"
            columns: ["contact_message_id"]
            isOneToOne: false
            referencedRelation: "contact_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_notes_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiry_status_events: {
        Row: {
          actor_id: string | null
          contact_message_id: string | null
          created_at: string
          id: number
          new_status: string
          previous_status: string | null
          quote_request_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          contact_message_id?: string | null
          created_at?: string
          id?: never
          new_status: string
          previous_status?: string | null
          quote_request_id?: string | null
        }
        Update: {
          actor_id?: string | null
          contact_message_id?: string | null
          created_at?: string
          id?: never
          new_status?: string
          previous_status?: string | null
          quote_request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inquiry_status_events_contact_message_id_fkey"
            columns: ["contact_message_id"]
            isOneToOne: false
            referencedRelation: "contact_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_status_events_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_activities: {
        Row: {
          day_id: string
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          day_id: string
          id?: string
          position: number
          title: string
        }
        Update: {
          day_id?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_activities_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_days: {
        Row: {
          accommodation: string
          attraction_id: string | null
          created_at: string
          day_number: number
          description: string
          id: string
          meals: string[] | null
          media_alt: string | null
          media_caption: string | null
          media_id: string | null
          title: string
          tour_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accommodation?: string
          attraction_id?: string | null
          created_at?: string
          day_number: number
          description: string
          id?: string
          meals?: string[] | null
          media_alt?: string | null
          media_caption?: string | null
          media_id?: string | null
          title: string
          tour_id: string
          updated_at?: string
        }
        Update: {
          accommodation?: string
          attraction_id?: string | null
          created_at?: string
          day_number?: number
          description?: string
          id?: string
          meals?: string[] | null
          media_alt?: string | null
          media_caption?: string | null
          media_id?: string | null
          title?: string
          tour_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_days_attraction_id_fkey"
            columns: ["attraction_id"]
            isOneToOne: false
            referencedRelation: "attractions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_days_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_days_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          alt_text: string
          bundled_path: string | null
          byte_size: number | null
          caption: string
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          height: number | null
          id: string
          kind: string
          license_name: string | null
          license_url: string | null
          mime_type: string | null
          source_url: string | null
          storage_bucket: string | null
          storage_path: string | null
          updated_at: string
          uploaded_by: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          bundled_path?: string | null
          byte_size?: number | null
          caption?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          height?: number | null
          id?: string
          kind: string
          license_name?: string | null
          license_url?: string | null
          mime_type?: string | null
          source_url?: string | null
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          alt_text?: string
          bundled_path?: string | null
          byte_size?: number | null
          caption?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          license_name?: string | null
          license_url?: string | null
          mime_type?: string | null
          source_url?: string | null
          storage_bucket?: string | null
          storage_path?: string | null
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: []
      }
      notification_outbox: {
        Row: {
          attempts: number
          contact_message_id: string | null
          created_at: string
          id: string
          idempotency_key: string
          kind: string
          last_error: string | null
          next_attempt_at: string
          provider_message_id: string | null
          quote_request_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          contact_message_id?: string | null
          created_at?: string
          id?: string
          idempotency_key: string
          kind: string
          last_error?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          quote_request_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          contact_message_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string
          kind?: string
          last_error?: string | null
          next_attempt_at?: string
          provider_message_id?: string | null
          quote_request_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_outbox_contact_message_id_fkey"
            columns: ["contact_message_id"]
            isOneToOne: false
            referencedRelation: "contact_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_outbox_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      pages: {
        Row: {
          archived_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          description: string
          id: string
          introduction: string
          key: string
          policy_status: string | null
          published_at: string | null
          published_revision_id: string | null
          review_topics: string[]
          seo_description: string | null
          seo_title: string | null
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          introduction?: string
          key: string
          policy_status?: string | null
          published_at?: string | null
          published_revision_id?: string | null
          review_topics?: string[]
          seo_description?: string | null
          seo_title?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          introduction?: string
          key?: string
          policy_status?: string | null
          published_at?: string | null
          published_revision_id?: string | null
          review_topics?: string[]
          seo_description?: string | null
          seo_title?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "pages_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      published_entries: {
        Row: {
          entity_id: string
          entity_type: string
          media_ids: string[]
          parent_key: string
          payload: NonNullable<Json>
          public_key: string
          published_at: string
          revision_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_type: string
          media_ids?: string[]
          parent_key?: string
          payload: NonNullable<Json>
          public_key: string
          published_at: string
          revision_id: string
          sort_order?: number
        }
        Update: {
          entity_id?: string
          entity_type?: string
          media_ids?: string[]
          parent_key?: string
          payload?: NonNullable<Json>
          public_key?: string
          published_at?: string
          revision_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "published_entries_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_destinations: {
        Row: {
          destination_id: string
          position: number
          quote_request_id: string
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          position: number
          quote_request_id: string
        }
        Update: {
          destination_id?: string
          position?: number
          quote_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_destinations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_destinations_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_experiences: {
        Row: {
          experience_id: string
          position: number
          quote_request_id: string
        }
        ComputedFields: never
        Insert: {
          experience_id: string
          position: number
          quote_request_id: string
        }
        Update: {
          experience_id?: string
          position?: number
          quote_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_experiences_experience_id_fkey"
            columns: ["experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_experiences_quote_request_id_fkey"
            columns: ["quote_request_id"]
            isOneToOne: false
            referencedRelation: "quote_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_requests: {
        Row: {
          accommodation_preference: string
          adults: number
          assigned_to: string | null
          budget_amount: number | null
          budget_currency: string | null
          children: number
          consent_version: string
          consented_at: string
          contact_method: string
          created_at: string
          departure_date: string | null
          email: string
          flexible_dates: boolean
          full_name: string
          id: string
          interests: string
          notes: string
          phone: string | null
          recommend_route: boolean
          reference: string
          residence: string
          return_date: string | null
          service_id: string | null
          service_name: string | null
          service_slug: string | null
          status: Database["public"]["Enums"]["quote_status"]
          tour_id: string | null
          tour_slug: string | null
          tour_title: string | null
          travel_style: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accommodation_preference: string
          adults: number
          assigned_to?: string | null
          budget_amount?: number | null
          budget_currency?: string | null
          children: number
          consent_version: string
          consented_at: string
          contact_method: string
          created_at?: string
          departure_date?: string | null
          email: string
          flexible_dates: boolean
          full_name: string
          id?: string
          interests?: string
          notes?: string
          phone?: string | null
          recommend_route?: boolean
          reference: string
          residence: string
          return_date?: string | null
          service_id?: string | null
          service_name?: string | null
          service_slug?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          tour_id?: string | null
          tour_slug?: string | null
          tour_title?: string | null
          travel_style: string
          updated_at?: string
        }
        Update: {
          accommodation_preference?: string
          adults?: number
          assigned_to?: string | null
          budget_amount?: number | null
          budget_currency?: string | null
          children?: number
          consent_version?: string
          consented_at?: string
          contact_method?: string
          created_at?: string
          departure_date?: string | null
          email?: string
          flexible_dates?: boolean
          full_name?: string
          id?: string
          interests?: string
          notes?: string
          phone?: string | null
          recommend_route?: boolean
          reference?: string
          residence?: string
          return_date?: string | null
          service_id?: string | null
          service_name?: string | null
          service_slug?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          tour_id?: string | null
          tour_slug?: string | null
          tour_title?: string | null
          travel_style?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_requests_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quote_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      service_destinations: {
        Row: {
          destination_id: string
          position: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          position: number
          service_id: string
        }
        Update: {
          destination_id?: string
          position?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_destinations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_destinations_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_experiences: {
        Row: {
          experience_id: string
          position: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          experience_id: string
          position: number
          service_id: string
        }
        Update: {
          experience_id?: string
          position?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_experiences_experience_id_fkey"
            columns: ["experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_experiences_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_media: {
        Row: {
          alt_override: string | null
          caption_override: string | null
          media_id: string
          position: number
          service_id: string
        }
        ComputedFields: never
        Insert: {
          alt_override?: string | null
          caption_override?: string | null
          media_id: string
          position: number
          service_id: string
        }
        Update: {
          alt_override?: string | null
          caption_override?: string | null
          media_id?: string
          position?: number
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_media_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_media_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          archived_at: string | null
          category: string
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          hero_alt: string | null
          hero_caption: string | null
          hero_media_id: string
          id: string
          introduction: string
          name: string
          overview: string
          published_at: string | null
          published_revision_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          summary: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          hero_alt?: string | null
          hero_caption?: string | null
          hero_media_id: string
          id?: string
          introduction: string
          name: string
          overview: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          summary: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          category?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          hero_alt?: string | null
          hero_caption?: string | null
          hero_media_id?: string
          id?: string
          introduction?: string
          name?: string
          overview?: string
          published_at?: string | null
          published_revision_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_hero_media_id_fkey"
            columns: ["hero_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          archived_at: string | null
          business_name: string
          contact_email: string | null
          contact_phone: string | null
          contact_verified: boolean
          contact_whatsapp: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          id: string
          office_address: string | null
          office_map_url: string | null
          published_at: string | null
          published_revision_id: string | null
          singleton: boolean
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          business_name?: string
          contact_email?: string | null
          contact_phone?: string | null
          contact_verified?: boolean
          contact_whatsapp?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          id?: string
          office_address?: string | null
          office_map_url?: string | null
          published_at?: string | null
          published_revision_id?: string | null
          singleton?: boolean
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          business_name?: string
          contact_email?: string | null
          contact_phone?: string | null
          contact_verified?: boolean
          contact_whatsapp?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          id?: string
          office_address?: string | null
          office_map_url?: string | null
          published_at?: string | null
          published_revision_id?: string | null
          singleton?: boolean
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "site_settings_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          invited_by: string | null
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          archived_at: string | null
          biography: string
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          id: string
          name: string
          portrait_media_id: string
          published_at: string | null
          published_revision_id: string | null
          role_title: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          biography: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          portrait_media_id: string
          published_at?: string | null
          published_revision_id?: string | null
          role_title: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          biography?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          portrait_media_id?: string
          published_at?: string | null
          published_revision_id?: string | null
          role_title?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_members_portrait_media_id_fkey"
            columns: ["portrait_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          archived_at: string | null
          attribution: string
          consent_evidence: string | null
          consent_recorded_at: string | null
          content_source: Database["public"]["Enums"]["content_source"]
          created_at: string
          created_by: string | null
          id: string
          published_at: string | null
          published_revision_id: string | null
          quote: string
          rating: number | null
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          attribution: string
          consent_evidence?: string | null
          consent_recorded_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          published_revision_id?: string | null
          quote: string
          rating?: number | null
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          archived_at?: string | null
          attribution?: string
          consent_evidence?: string | null
          consent_recorded_at?: string | null
          content_source?: Database["public"]["Enums"]["content_source"]
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          published_revision_id?: string | null
          quote?: string
          rating?: number | null
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "testimonials_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_attractions: {
        Row: {
          attraction_id: string
          position: number
          tour_id: string
        }
        ComputedFields: never
        Insert: {
          attraction_id: string
          position: number
          tour_id: string
        }
        Update: {
          attraction_id?: string
          position?: number
          tour_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_attractions_attraction_id_fkey"
            columns: ["attraction_id"]
            isOneToOne: false
            referencedRelation: "attractions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_attractions_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_destinations: {
        Row: {
          destination_id: string
          position: number
          tour_id: string
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          position: number
          tour_id: string
        }
        Update: {
          destination_id?: string
          position?: number
          tour_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_destinations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_destinations_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_experiences: {
        Row: {
          experience_id: string
          position: number
          tour_id: string
        }
        ComputedFields: never
        Insert: {
          experience_id: string
          position: number
          tour_id: string
        }
        Update: {
          experience_id?: string
          position?: number
          tour_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_experiences_experience_id_fkey"
            columns: ["experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_experiences_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_media: {
        Row: {
          alt_override: string | null
          caption_override: string | null
          media_id: string
          position: number
          tour_id: string
        }
        ComputedFields: never
        Insert: {
          alt_override?: string | null
          caption_override?: string | null
          media_id: string
          position: number
          tour_id: string
        }
        Update: {
          alt_override?: string | null
          caption_override?: string | null
          media_id?: string
          position?: number
          tour_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tour_media_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tour_media_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      tours: {
        Row: {
          accommodation: string
          archived_at: string | null
          budget_tier: string
          catalog_created_at: string
          content_source: Database["public"]["Enums"]["content_source"]
          cover_alt: string | null
          cover_caption: string | null
          cover_media_id: string
          created_at: string
          created_by: string | null
          difficulty: string
          duration_days: number
          exclusions: string[]
          highlights: string[]
          id: string
          inclusions: string[]
          notes: string[]
          overview: string
          packing: string[]
          price_currency: string | null
          primary_experience_id: string
          published_at: string | null
          published_revision_id: string | null
          recommendations: string[]
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          starting_price_minor: number | null
          status: Database["public"]["Enums"]["content_status"]
          story: string
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          accommodation?: string
          archived_at?: string | null
          budget_tier: string
          catalog_created_at?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          cover_alt?: string | null
          cover_caption?: string | null
          cover_media_id: string
          created_at?: string
          created_by?: string | null
          difficulty?: string
          duration_days: number
          exclusions?: string[]
          highlights?: string[]
          id?: string
          inclusions?: string[]
          notes?: string[]
          overview: string
          packing?: string[]
          price_currency?: string | null
          primary_experience_id: string
          published_at?: string | null
          published_revision_id?: string | null
          recommendations?: string[]
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          starting_price_minor?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          story?: string
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          accommodation?: string
          archived_at?: string | null
          budget_tier?: string
          catalog_created_at?: string
          content_source?: Database["public"]["Enums"]["content_source"]
          cover_alt?: string | null
          cover_caption?: string | null
          cover_media_id?: string
          created_at?: string
          created_by?: string | null
          difficulty?: string
          duration_days?: number
          exclusions?: string[]
          highlights?: string[]
          id?: string
          inclusions?: string[]
          notes?: string[]
          overview?: string
          packing?: string[]
          price_currency?: string | null
          primary_experience_id?: string
          published_at?: string | null
          published_revision_id?: string | null
          recommendations?: string[]
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          starting_price_minor?: number | null
          status?: Database["public"]["Enums"]["content_status"]
          story?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tours_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tours_primary_experience_id_fkey"
            columns: ["primary_experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tours_published_revision_fk"
            columns: ["published_revision_id"]
            isOneToOne: false
            referencedRelation: "content_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      intake_submit_contact: {
        Args: {
          p_consent_version: string
          p_fingerprint: string
          p_idempotency_key: string
          p_payload: Json
          p_request_hash: string
        }
        Returns: Json
      }
      intake_submit_quote: {
        Args: {
          p_consent_version: string
          p_fingerprint: string
          p_idempotency_key: string
          p_payload: Json
          p_request_hash: string
        }
        Returns: Json
      }
      publish_content: {
        Args: { p_entity_id: string; p_entity_type: string }
        Returns: string
      }
      set_staff_access: {
        Args: {
          p_active: boolean
          p_role: Database["public"]["Enums"]["staff_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      unpublish_content: {
        Args: {
          p_archive?: boolean
          p_entity_id: string
          p_entity_type: string
        }
        Returns: undefined
      }
    }
    Enums: {
      contact_status: "new" | "in_progress" | "resolved" | "spam" | "archived"
      content_source: "development-fixture" | "business-verified"
      content_status: "draft" | "published" | "archived"
      quote_status:
        | "new"
        | "contacted"
        | "qualified"
        | "proposal_sent"
        | "won"
        | "lost"
        | "spam"
        | "archived"
      staff_role: "administrator" | "editor" | "agent"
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
      contact_status: ["new", "in_progress", "resolved", "spam", "archived"],
      content_source: ["development-fixture", "business-verified"],
      content_status: ["draft", "published", "archived"],
      quote_status: [
        "new",
        "contacted",
        "qualified",
        "proposal_sent",
        "won",
        "lost",
        "spam",
        "archived",
      ],
      staff_role: ["administrator", "editor", "agent"],
    },
  },
} as const
