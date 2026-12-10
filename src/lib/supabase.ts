import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createDirectPgSupabaseClient } from './pg-supabase-adapter';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://punhmwlpaghmjndpyusf.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB1bmhtd2xwYWdobWpuZHB5dXNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEwODM3NzcsImV4cCI6MjEwNjY1OTc3N30.OVKPb7uugpCuXamYCqv-q7jTiPhNLxzAG1oMkQ9L6iU';

// Browser client for public operations
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

// Server-side admin client: uses Direct PostgreSQL (`DATABASE_URL` port 5432)
// whenever available on Node.js so REST/egress limits never disrupt operations.
let adminClient: SupabaseClient | null = null;
export function getAdminSupabase(): SupabaseClient {
  if (!adminClient) {
    if (typeof window === 'undefined' && process.env.DATABASE_URL) {
      adminClient = createDirectPgSupabaseClient() as unknown as SupabaseClient;
      return adminClient;
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      throw new Error('Missing DATABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable');
    }
    adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });
  }
  return adminClient;
}
