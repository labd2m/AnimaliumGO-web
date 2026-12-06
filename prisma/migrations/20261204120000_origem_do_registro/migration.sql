-- Origem de cada registro do Diário, para o Mapa do Diário no app:
-- "catalogacao" (catalogado no mapa), "ovo" (chocou no servidor) ou "troca" (recebido de outro jogador).
-- Os registros que já existem ficam como "catalogacao", que era a única origem até os ovos e as
-- trocas passarem a ser registrados no servidor.
ALTER TABLE "AnimalUsuario" ADD COLUMN "origem" TEXT NOT NULL DEFAULT 'catalogacao';
