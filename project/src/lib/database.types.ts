export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          github_username: string | null
          github_access_token: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          github_username?: string | null
          github_access_token?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          github_username?: string | null
          github_access_token?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      projects: {
        Row: {
          id: string
          user_id: string
          name: string
          github_repo_url: string
          github_repo_name: string
          branch: string
          build_command: string
          output_directory: string
          install_command: string
          framework: string | null
          status: 'active' | 'paused' | 'error'
          subdomain: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          github_repo_url: string
          github_repo_name: string
          branch?: string
          build_command?: string
          output_directory?: string
          install_command?: string
          framework?: string | null
          status?: 'active' | 'paused' | 'error'
          subdomain: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          github_repo_url?: string
          github_repo_name?: string
          branch?: string
          build_command?: string
          output_directory?: string
          install_command?: string
          framework?: string | null
          status?: 'active' | 'paused' | 'error'
          subdomain?: string
          created_at?: string
          updated_at?: string
        }
      }
      deployments: {
        Row: {
          id: string
          project_id: string
          commit_sha: string
          commit_message: string | null
          branch: string
          status: 'pending' | 'building' | 'success' | 'failed' | 'cancelled'
          build_logs: string | null
          deploy_url: string | null
          build_time: number
          started_at: string | null
          completed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          commit_sha: string
          commit_message?: string | null
          branch: string
          status?: 'pending' | 'building' | 'success' | 'failed' | 'cancelled'
          build_logs?: string | null
          deploy_url?: string | null
          build_time?: number
          started_at?: string | null
          completed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          commit_sha?: string
          commit_message?: string | null
          branch?: string
          status?: 'pending' | 'building' | 'success' | 'failed' | 'cancelled'
          build_logs?: string | null
          deploy_url?: string | null
          build_time?: number
          started_at?: string | null
          completed_at?: string | null
          created_at?: string
        }
      }
      domains: {
        Row: {
          id: string
          project_id: string
          domain: string
          is_verified: boolean
          verification_token: string
          ssl_status: 'pending' | 'active' | 'failed' | 'expired'
          ssl_issued_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          domain: string
          is_verified?: boolean
          verification_token?: string
          ssl_status?: 'pending' | 'active' | 'failed' | 'expired'
          ssl_issued_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          domain?: string
          is_verified?: boolean
          verification_token?: string
          ssl_status?: 'pending' | 'active' | 'failed' | 'expired'
          ssl_issued_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      environment_variables: {
        Row: {
          id: string
          project_id: string
          key: string
          value: string
          is_secret: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          key: string
          value: string
          is_secret?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          key?: string
          value?: string
          is_secret?: boolean
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
