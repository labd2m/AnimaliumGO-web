import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL as string;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY as string;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error("Faltam variáveis de ambiente do Supabase no .env");
}

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Cliente novo a cada login/refresh
export const criarClienteAuth = () =>
  createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
