/* ============================================================================
   CLIENTE SUPABASE
   Centraliza a conexão com o banco PostgreSQL para todos os módulos do sistema
   ============================================================================ */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY ausentes no arquivo frontend/.env');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);