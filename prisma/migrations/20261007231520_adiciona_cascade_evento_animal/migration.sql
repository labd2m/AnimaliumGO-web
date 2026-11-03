-- DropForeignKey
ALTER TABLE "EventoAnimal" DROP CONSTRAINT "EventoAnimal_idEvento_fkey";

-- AddForeignKey
ALTER TABLE "EventoAnimal" ADD CONSTRAINT "EventoAnimal_idEvento_fkey" FOREIGN KEY ("idEvento") REFERENCES "Evento"("idEvento") ON DELETE CASCADE ON UPDATE CASCADE;
