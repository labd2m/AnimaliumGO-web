-- CreateTable
CREATE TABLE "RetanguloEvento" (
    "idRetangulo" SERIAL NOT NULL,
    "idEvento" INTEGER NOT NULL,
    "lat_sw" DOUBLE PRECISION NOT NULL,
    "lng_sw" DOUBLE PRECISION NOT NULL,
    "lat_ne" DOUBLE PRECISION NOT NULL,
    "lng_ne" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "RetanguloEvento_pkey" PRIMARY KEY ("idRetangulo")
);

-- AddForeignKey
ALTER TABLE "RetanguloEvento" ADD CONSTRAINT "RetanguloEvento_idEvento_fkey" FOREIGN KEY ("idEvento") REFERENCES "Evento"("idEvento") ON DELETE CASCADE ON UPDATE CASCADE;
