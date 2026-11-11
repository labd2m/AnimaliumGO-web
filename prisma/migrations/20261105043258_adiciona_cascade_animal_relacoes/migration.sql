-- DropForeignKey
ALTER TABLE "AnimalUsuario" DROP CONSTRAINT "AnimalUsuario_idAnimal_fkey";

-- DropForeignKey
ALTER TABLE "EventoAnimal" DROP CONSTRAINT "EventoAnimal_idAnimal_fkey";

-- DropForeignKey
ALTER TABLE "Ovo" DROP CONSTRAINT "Ovo_idAnimal_fkey";

-- DropForeignKey
ALTER TABLE "ReportVGI" DROP CONSTRAINT "ReportVGI_idAnimalSugerido_fkey";

-- AddForeignKey
ALTER TABLE "AnimalUsuario" ADD CONSTRAINT "AnimalUsuario_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportVGI" ADD CONSTRAINT "ReportVGI_idAnimalSugerido_fkey" FOREIGN KEY ("idAnimalSugerido") REFERENCES "Animal"("idAnimal") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoAnimal" ADD CONSTRAINT "EventoAnimal_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE CASCADE ON UPDATE CASCADE;
