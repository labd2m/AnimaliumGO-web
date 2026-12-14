-- Relatos VGI de jogadores nível 10+ são aprovados sem passar por um ADM.
-- A coluna marca essa aprovação automática; uma decisão manual posterior volta para false.
ALTER TABLE "ReportVGI" ADD COLUMN "aprovadoAutomaticamente" BOOLEAN NOT NULL DEFAULT false;
