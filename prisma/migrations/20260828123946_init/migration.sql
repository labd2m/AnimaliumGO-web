-- CreateTable
CREATE TABLE "Usuario" (
    "login" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "sexo" TEXT NOT NULL,
    "foto" TEXT,
    "dtCadastro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "temSessao" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("login")
);

-- CreateTable
CREATE TABLE "Animal" (
    "idAnimal" SERIAL NOT NULL,
    "classe" TEXT NOT NULL,
    "subordem" TEXT NOT NULL,
    "familia" TEXT NOT NULL,
    "nomePopular" TEXT NOT NULL,
    "nomeCientifico" TEXT NOT NULL,
    "foto" INTEGER NOT NULL,
    "fonte" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "mapa" TEXT NOT NULL,
    "habitat" TEXT NOT NULL,
    "periculosidade" TEXT NOT NULL,
    "statusIUCN" TEXT NOT NULL,
    "habito" TEXT NOT NULL,
    "dieta" TEXT NOT NULL,
    "tamanhoMedio" TEXT NOT NULL,
    "pesoMedio" TEXT NOT NULL,
    "idAnimalBase" INTEGER,

    CONSTRAINT "Animal_pkey" PRIMARY KEY ("idAnimal")
);

-- CreateTable
CREATE TABLE "RetanguloEnvolvente" (
    "idRetangulo" SERIAL NOT NULL,
    "idAnimal" INTEGER NOT NULL,
    "lat_p1" DOUBLE PRECISION NOT NULL,
    "lng_p1" DOUBLE PRECISION NOT NULL,
    "lat_p2" DOUBLE PRECISION NOT NULL,
    "lng_p2" DOUBLE PRECISION NOT NULL,
    "lat_p3" DOUBLE PRECISION NOT NULL,
    "lng_p3" DOUBLE PRECISION NOT NULL,
    "lat_p4" DOUBLE PRECISION NOT NULL,
    "lng_p4" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "RetanguloEnvolvente_pkey" PRIMARY KEY ("idRetangulo")
);

-- CreateTable
CREATE TABLE "AnimalUsuario" (
    "login" TEXT NOT NULL,
    "idAnimal" INTEGER NOT NULL,
    "dtCaptura" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "estaBloqueado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AnimalUsuario_pkey" PRIMARY KEY ("login","idAnimal","dtCaptura")
);

-- CreateTable
CREATE TABLE "ReportVGI" (
    "idReport" SERIAL NOT NULL,
    "loginUsuario" TEXT NOT NULL,
    "idAnimalSugerido" INTEGER NOT NULL,
    "fotoReal" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pendente',
    "dtReport" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportVGI_pkey" PRIMARY KEY ("idReport")
);

-- CreateTable
CREATE TABLE "Evento" (
    "idEvento" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "dataInicio" TIMESTAMP(3) NOT NULL,
    "dataFim" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Evento_pkey" PRIMARY KEY ("idEvento")
);

-- CreateTable
CREATE TABLE "EventoAnimal" (
    "idEvento" INTEGER NOT NULL,
    "idAnimal" INTEGER NOT NULL,
    "taxaAparicao" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "EventoAnimal_pkey" PRIMARY KEY ("idEvento","idAnimal")
);

-- CreateTable
CREATE TABLE "TipoOvo" (
    "idTipoOvo" TEXT NOT NULL,
    "foto" INTEGER NOT NULL,
    "fotoIncubadora" INTEGER NOT NULL,
    "quilometragem" DOUBLE PRECISION NOT NULL,
    "cor" TEXT NOT NULL,

    CONSTRAINT "TipoOvo_pkey" PRIMARY KEY ("idTipoOvo")
);

-- CreateTable
CREATE TABLE "Ovo" (
    "idOvo" SERIAL NOT NULL,
    "idAnimal" INTEGER NOT NULL,
    "idTipoOvo" TEXT NOT NULL,
    "loginUsuario" TEXT NOT NULL,
    "incubado" BOOLEAN NOT NULL,
    "chocado" BOOLEAN NOT NULL,
    "exibido" BOOLEAN NOT NULL,
    "kmAndado" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Ovo_pkey" PRIMARY KEY ("idOvo")
);

-- AddForeignKey
ALTER TABLE "Animal" ADD CONSTRAINT "Animal_idAnimalBase_fkey" FOREIGN KEY ("idAnimalBase") REFERENCES "Animal"("idAnimal") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetanguloEnvolvente" ADD CONSTRAINT "RetanguloEnvolvente_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnimalUsuario" ADD CONSTRAINT "AnimalUsuario_login_fkey" FOREIGN KEY ("login") REFERENCES "Usuario"("login") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnimalUsuario" ADD CONSTRAINT "AnimalUsuario_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportVGI" ADD CONSTRAINT "ReportVGI_loginUsuario_fkey" FOREIGN KEY ("loginUsuario") REFERENCES "Usuario"("login") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportVGI" ADD CONSTRAINT "ReportVGI_idAnimalSugerido_fkey" FOREIGN KEY ("idAnimalSugerido") REFERENCES "Animal"("idAnimal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoAnimal" ADD CONSTRAINT "EventoAnimal_idEvento_fkey" FOREIGN KEY ("idEvento") REFERENCES "Evento"("idEvento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoAnimal" ADD CONSTRAINT "EventoAnimal_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_idAnimal_fkey" FOREIGN KEY ("idAnimal") REFERENCES "Animal"("idAnimal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_idTipoOvo_fkey" FOREIGN KEY ("idTipoOvo") REFERENCES "TipoOvo"("idTipoOvo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ovo" ADD CONSTRAINT "Ovo_loginUsuario_fkey" FOREIGN KEY ("loginUsuario") REFERENCES "Usuario"("login") ON DELETE RESTRICT ON UPDATE CASCADE;
