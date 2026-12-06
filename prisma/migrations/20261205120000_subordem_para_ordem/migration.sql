-- A equipe de Biologia padronizou o nível taxonômico como Ordem (antes Subordem).
-- Só renomeia a coluna: os valores guardados são mantidos.
ALTER TABLE "Animal" RENAME COLUMN "subordem" TO "ordem";
