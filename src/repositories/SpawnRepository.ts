import { prisma } from "../integrations/prisma";

export class SpawnRepository {
  // Animais com pelo menos 1 retângulo de habitat contendo o ponto.
  // O "some" garante que cada animal venha 1 vez só, mesmo com retângulos sobrepostos.
  async findAnimaisNoHabitat(lat: number, lng: number) {
    return prisma.animal.findMany({
      where: {
        retangulos: {
          some: {
            lat_sw: { lte: lat },
            lat_ne: { gte: lat },
            lng_sw: { lte: lng },
            lng_ne: { gte: lng },
          },
        },
      },
    });
  }

  // Relatos VGI aprovados cujo quadrado de influência contém o ponto.
  // (Usuário dentro do quadrado do relato <=> relato dentro do quadrado do usuário.)
  async findRelatosVgiProximos(lat: number, lng: number, dLat: number, dLng: number) {
    return prisma.reportVGI.findMany({
      where: {
        status: "Aprovado",
        latitude: { gte: lat - dLat, lte: lat + dLat },
        longitude: { gte: lng - dLng, lte: lng + dLng },
      },
      include: { animal: true },
    });
  }
}
