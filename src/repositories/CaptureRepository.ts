import { prisma } from "../integrations/prisma";
import { Animal, AnimalUsuario, Prisma } from "@prisma/client";

// Filtro de "evento ativo cobrindo o ponto": no período e com o ponto dentro de algum
// retângulo do evento — ou sem retângulos (evento global, mesma regra do painel web e do app).
// fimAPartirDe permite tolerância na catalogação (evento que acabou de terminar ainda vale).
export const eventoAtivoNoPonto = (
  lat: number,
  lng: number,
  agora: Date,
  fimAPartirDe: Date = agora,
): Prisma.EventoWhereInput => ({
  dataInicio: { lte: agora },
  dataFim: { gte: fimAPartirDe },
  OR: [
    { retangulos: { none: {} } },
    {
      retangulos: {
        some: {
          lat_sw: { lte: lat },
          lat_ne: { gte: lat },
          lng_sw: { lte: lng },
          lng_ne: { gte: lng },
        },
      },
    },
  ],
});

export class CaptureRepository {
  // O animal faz parte de um evento ativo que cobre o ponto? (fimAPartirDe = tolerância)
  async isAnimalEmEventoAtivoNoPonto(
    idAnimal: number,
    lat: number,
    lng: number,
    agora: Date,
    fimAPartirDe: Date,
  ): Promise<boolean> {
    const total = await prisma.eventoAnimal.count({
      where: { idAnimal, evento: eventoAtivoNoPonto(lat, lng, agora, fimAPartirDe) },
    });
    return total > 0;
  }

  // O usuário já tem a espécie no Diário? (usado para validar trocas)
  async usuarioTemEspecie(usuarioId: string, idAnimal: number): Promise<boolean> {
    const total = await prisma.animalUsuario.count({ where: { usuarioId, idAnimal } });
    return total > 0;
  }

  async create(data: any): Promise<AnimalUsuario> {
    return prisma.animalUsuario.create({
      data,
      include: { animal: true },
    });
  }

  // Só o hábito (checagem de horário da captura). null = animal não existe.
  async findHabito(idAnimal: number): Promise<{ habito: string } | null> {
    return prisma.animal.findUnique({
      where: { idAnimal },
      select: { habito: true },
    });
  }

  // Cada registro do Diário com o ponto, a data e a origem (Mapa do Diário no app).
  // Só os campos da espécie que o marcador usa, sem retângulos nem textos longos.
  async findRegistrosDoUsuario(usuarioId: string) {
    return prisma.animalUsuario.findMany({
      where: { usuarioId },
      select: {
        idAnimal: true,
        latitude: true,
        longitude: true,
        dtCaptura: true,
        origem: true,
        animal: {
          select: { idAnimal: true, nomePopular: true, nomeCientifico: true, foto: true },
        },
      },
      orderBy: { dtCaptura: "desc" },
    });
  }

  async findCapturedAnimalsByUser(usuarioId: string): Promise<Animal[]> {
    return prisma.animal.findMany({
      where: { capturas: { some: { usuarioId } } },
      include: { retangulos: true },
    });
  }

  async isWithinAnimalArea(
    idAnimal: number,
    lat: number,
    lng: number,
    dLat: number,
    dLng: number,
  ): Promise<boolean> {
    const insideRectangle = await prisma.retanguloEnvolvente.count({
      where: {
        idAnimal,
        lat_sw: { lte: lat },
        lat_ne: { gte: lat },
        lng_sw: { lte: lng },
        lng_ne: { gte: lng },
      },
    });
    if (insideRectangle > 0) return true;

    const nearApprovedVgi = await prisma.reportVGI.count({
      where: {
        idAnimalSugerido: idAnimal,
        status: "Aprovado",
        latitude: { gte: lat - dLat, lte: lat + dLat },
        longitude: { gte: lng - dLng, lte: lng + dLng },
      },
    });
    return nearApprovedVgi > 0;
  }
}
