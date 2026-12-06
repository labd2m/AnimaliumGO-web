import { prisma } from "../integrations/prisma";
import { Ovo } from "@prisma/client";

// Campos da espécie devolvidos ao app quando um ovo choca (o suficiente para o aviso com foto)
const ESPECIE_RESUMO = {
  idAnimal: true,
  nomePopular: true,
  nomeCientifico: true,
  foto: true,
  classe: true,
} as const;

export class OvoRepository {
  // Ovos ainda não chocados do jogador, do mais antigo para o mais novo
  async findAtivosDoUsuario(usuarioId: string): Promise<Ovo[]> {
    return prisma.ovo.findMany({
      where: { usuarioId, chocado: false },
      orderBy: { dtObtido: "asc" },
    });
  }

  async findById(idOvo: number): Promise<Ovo | null> {
    return prisma.ovo.findUnique({ where: { idOvo } });
  }

  async create(usuarioId: string, cor: string): Promise<Ovo> {
    return prisma.ovo.create({ data: { usuarioId, cor } });
  }

  async incubar(idOvo: number): Promise<Ovo> {
    return prisma.ovo.update({ where: { idOvo }, data: { incubado: true } });
  }

  async atualizarKm(idOvo: number, kmAndado: number): Promise<Ovo> {
    return prisma.ovo.update({ where: { idOvo }, data: { kmAndado } });
  }

  // Espécies que podem sair de um ovo: só as aves
  async findEspeciesParaOvo() {
    return prisma.animal.findMany({
      where: { classe: { equals: "Aves", mode: "insensitive" } },
      select: ESPECIE_RESUMO,
    });
  }

  // Choca o ovo e registra a espécie no Diário do jogador numa única transação:
  // ou as duas coisas acontecem, ou nenhuma.
  async chocar(
    ovo: Ovo,
    kmAndado: number,
    idAnimal: number,
    latitude: number,
    longitude: number,
  ) {
    const agora = new Date();
    return prisma.$transaction([
      prisma.ovo.update({
        where: { idOvo: ovo.idOvo },
        data: { kmAndado, chocado: true, idAnimal, dtChocado: agora },
      }),
      prisma.animalUsuario.create({
        data: { usuarioId: ovo.usuarioId, idAnimal, latitude, longitude, dtCaptura: agora, origem: "ovo" },
      }),
    ]);
  }
}
