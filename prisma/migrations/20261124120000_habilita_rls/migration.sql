-- Bloqueia o acesso direto às tabelas pela API REST do Supabase (PostgREST) com a anon key.
-- RLS ligado SEM policies = nega tudo para os papéis "anon" e "authenticated".
-- Não afeta o backend: o Prisma conecta como "postgres" (dono das tabelas, ignora RLS) e o
-- client Supabase do backend usa a service key (ignora RLS). O frontend usa o Supabase só
-- para Auth e Storage; o app Android fala apenas com o backend.
-- ENABLE ROW LEVEL SECURITY é idempotente: tabelas que já tinham RLS não mudam.

ALTER TABLE "Ovo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TipoOvo" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Usuario" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Animal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AnimalUsuario" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReportVGI" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RetanguloEnvolvente" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PresetHabitat" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RetanguloPreset" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Evento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RetanguloEvento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventoAnimal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;

-- Defesa extra: tira os privilégios de tabela dos papéis públicos do Supabase.
-- Os papéis só existem no Supabase; o IF evita erro no shadow database do "prisma migrate dev".
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "Ovo", "TipoOvo" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "Ovo", "TipoOvo" FROM authenticated;
  END IF;
END
$$;
