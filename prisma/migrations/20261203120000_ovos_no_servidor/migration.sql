-- Ovos passam a ser guardados e chocados no servidor, ligados ao usuário.
-- Todos os ovos são iguais (a cor é só estética), então TipoOvo deixa de existir.
-- A espécie (idAnimal) só é definida quando o ovo choca.
-- As tabelas Ovo e TipoOvo nunca foram preenchidas (os ovos ficavam só no aparelho);
-- o DELETE garante que o NOT NULL de "cor" não falhe caso exista alguma linha de teste.
-- O RLS ligado em 20261124120000_habilita_rls continua valendo para "Ovo".

DELETE FROM "Ovo";

-- DropForeignKey
ALTER TABLE "Ovo" DROP CONSTRAINT "Ovo_idAnimal_fkey";

-- DropForeignKey
ALTER TABLE "Ovo" DROP CONSTRAINT "Ovo_idTipoOvo_fkey";

-- DropForeignKey
ALTER TABLE "Ovo" DROP CONSTRAINT "Ovo_usuarioId_fkey";

-- AlterTable
ALTER TABLE "Ovo" DROP COLUMN "exibido",
DROP COLUMN "idTipoOvo",
ADD COLUMN     "cor" TEXT NOT NULL,
ADD COLUMN     "dtChocado" TIMESTAMP(3),
ADD COLUMN     "dtObtido" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "idAnimal" DROP NOT NULL,
ALTER COLUMN "incubado" SET DEFAULT false,
ALTER COLUMN "chocado" SET DEFAULT false,
ALTER COLUMN "kmAndado" SET DEFAULT 0;

-- DropTable
DROP TABLE "TipoOvo";

-- CreateIndex
CREATE INDEX "Ovo_usuarioId_chocado_idx" ON "Ovo"("usuarioId", "chocado");

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE SET NULL ON UPDATE CASCADE;
