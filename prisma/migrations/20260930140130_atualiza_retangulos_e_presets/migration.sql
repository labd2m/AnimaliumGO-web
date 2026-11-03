/*
  Warnings:

  - You are about to drop the column `lat_p1` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lat_p2` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lat_p3` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lat_p4` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lng_p1` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lng_p2` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lng_p3` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - You are about to drop the column `lng_p4` on the `RetanguloEnvolvente` table. All the data in the column will be lost.
  - Added the required column `lat_ne` to the `RetanguloEnvolvente` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lat_sw` to the `RetanguloEnvolvente` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lng_ne` to the `RetanguloEnvolvente` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lng_sw` to the `RetanguloEnvolvente` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "RetanguloEnvolvente" DROP CONSTRAINT "RetanguloEnvolvente_idAnimal_fkey";

-- AlterTable
ALTER TABLE "RetanguloEnvolvente" DROP COLUMN "lat_p1",
DROP COLUMN "lat_p2",
DROP COLUMN "lat_p3",
DROP COLUMN "lat_p4",
DROP COLUMN "lng_p1",
DROP COLUMN "lng_p2",
DROP COLUMN "lng_p3",
DROP COLUMN "lng_p4",
ADD COLUMN     "lat_ne" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "lat_sw" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "lng_ne" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "lng_sw" DOUBLE PRECISION NOT NULL;

-- CreateTable
CREATE TABLE "PresetHabitat" (
    "idPreset" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "PresetHabitat_pkey" PRIMARY KEY ("idPreset")
);

-- CreateTable
CREATE TABLE "RetanguloPreset" (
    "idRetangulo" SERIAL NOT NULL,
    "idPreset" INTEGER NOT NULL,
    "lat_sw" DOUBLE PRECISION NOT NULL,
    "lng_sw" DOUBLE PRECISION NOT NULL,
    "lat_ne" DOUBLE PRECISION NOT NULL,
    "lng_ne" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "RetanguloPreset_pkey" PRIMARY KEY ("idRetangulo")
);

-- CreateIndex
CREATE UNIQUE INDEX "PresetHabitat_nome_key" ON "PresetHabitat"("nome");

-- AddForeignKey
ALTER TABLE "RetanguloEnvolvente" ADD CONSTRAINT "RetanguloEnvolvente_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetanguloPreset" ADD CONSTRAINT "RetanguloPreset_idPreset_fkey" FOREIGN KEY ("idPreset") REFERENCES "PresetHabitat"("idPreset") ON DELETE CASCADE ON UPDATE CASCADE;
