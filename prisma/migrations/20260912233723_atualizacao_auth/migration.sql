/*
  Warnings:

  - The primary key for the `AnimalUsuario` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `login` on the `AnimalUsuario` table. All the data in the column will be lost.
  - You are about to drop the column `loginUsuario` on the `Ovo` table. All the data in the column will be lost.
  - You are about to drop the column `loginUsuario` on the `ReportVGI` table. All the data in the column will be lost.
  - The primary key for the `Usuario` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `login` on the `Usuario` table. All the data in the column will be lost.
  - You are about to drop the column `senha` on the `Usuario` table. All the data in the column will be lost.
  - The `temSessao` column on the `Usuario` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `usuarioId` to the `AnimalUsuario` table without a default value. This is not possible if the table is not empty.
  - Added the required column `usuarioId` to the `Ovo` table without a default value. This is not possible if the table is not empty.
  - Added the required column `usuarioId` to the `ReportVGI` table without a default value. This is not possible if the table is not empty.
  - Added the required column `id` to the `Usuario` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "AnimalUsuario" DROP CONSTRAINT "AnimalUsuario_login_fkey";

-- DropForeignKey
ALTER TABLE "Ovo" DROP CONSTRAINT "Ovo_loginUsuario_fkey";

-- DropForeignKey
ALTER TABLE "ReportVGI" DROP CONSTRAINT "ReportVGI_loginUsuario_fkey";

-- AlterTable
ALTER TABLE "AnimalUsuario" DROP CONSTRAINT "AnimalUsuario_pkey",
DROP COLUMN "login",
ADD COLUMN     "usuarioId" TEXT NOT NULL,
ADD CONSTRAINT "AnimalUsuario_pkey" PRIMARY KEY ("usuarioId", "idAnimal", "dtCaptura");

-- AlterTable
ALTER TABLE "Ovo" DROP COLUMN "loginUsuario",
ADD COLUMN     "usuarioId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "ReportVGI" DROP COLUMN "loginUsuario",
ADD COLUMN     "usuarioId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Usuario" DROP CONSTRAINT "Usuario_pkey",
DROP COLUMN "login",
DROP COLUMN "senha",
ADD COLUMN     "id" TEXT NOT NULL,
DROP COLUMN "temSessao",
ADD COLUMN     "temSessao" BOOLEAN NOT NULL DEFAULT false,
ADD CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id");

-- AddForeignKey
ALTER TABLE "AnimalUsuario" ADD CONSTRAINT "AnimalUsuario_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportVGI" ADD CONSTRAINT "ReportVGI_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
