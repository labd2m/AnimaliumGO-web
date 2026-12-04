// Cadastra as 7 zonas da Zona da Mata como presets de habitat (1 retângulo cada), para o
// importador da planilha associar "Zonas: Juiz de Fora, Muriaé..." aos retângulos.
//
// Uso (na pasta backend, com o .env do banco):
//   npx tsx scripts/cadastrar-zonas.ts --simular   -> só mostra o que faria
//   npx tsx scripts/cadastrar-zonas.ts             -> grava
// Preset com o mesmo nome já cadastrado é mantido como está (o script não duplica nem altera).
import "dotenv/config";
import { prisma } from "../src/integrations/prisma";
import { ZONAS_DA_MATA } from "../src/utils/zonasDaMata";

type Ponto = [number, number];

// Polígonos desenhados no geojson.io. Como no GeoJSON, cada ponto é [longitude, latitude]
// (o contrário do banco), e o 5º ponto repete o 1º para fechar o retângulo.
const POLIGONOS: Record<(typeof ZONAS_DA_MATA)[number], Ponto[]> = {
  Cataguases: [
    [-42.1914387, -21.2212697],
    [-42.8942569, -21.2212697],
    [-42.8942569, -21.9764715],
    [-42.1914387, -21.9764715],
    [-42.1914387, -21.2212697],
  ],
  "Juiz de Fora": [
    [-42.894256643008305, -21.372515517226205],
    [-44.1793752, -21.372515517226205],
    [-44.1793752, -22.2285065],
    [-42.894256643008305, -22.2285065],
    [-42.894256643008305, -21.372515517226205],
  ],
  Manhuaçu: [
    [-41.412709, -20.4818686],
    [-42.3126057, -20.4818686],
    [-42.3126057, -19.8319153],
    [-41.412709, -19.8319153],
    [-41.412709, -20.4818686],
  ],
  Muriaé: [
    [-42.8942568, -21.2212698],
    [-41.8254293, -21.2212698],
    [-41.8254293, -20.4832713],
    [-42.8942568, -20.4832713],
    [-42.8942568, -21.2212698],
  ],
  "Ponte Nova": [
    [-42.3126058, -19.8319153],
    [-43.1700388, -19.8319153],
    [-43.1700388, -20.4833057],
    [-42.3126058, -20.4833057],
    [-42.3126058, -19.8319153],
  ],
  Ubá: [
    [-43.4510116, -20.9860254],
    [-42.8942569, -20.9860254],
    [-42.8942569, -21.3725155],
    [-43.4510116, -21.3725155],
    [-43.4510116, -20.9860254],
  ],
  Viçosa: [
    [-42.5228447, -20.588964590104325],
    [-43.6186251, -20.588964590104325],
    [-43.6186251, -20.986025],
    [-42.5228447, -20.986025],
    [-42.5228447, -20.588964590104325],
  ],
};

// Só os cantos importam: sudoeste = menores lat/lng, nordeste = maiores
const retangulo = (pontos: Ponto[]) => {
  const lngs = pontos.map(([lng]) => lng);
  const lats = pontos.map(([, lat]) => lat);
  return {
    lat_sw: Math.min(...lats),
    lng_sw: Math.min(...lngs),
    lat_ne: Math.max(...lats),
    lng_ne: Math.max(...lngs),
  };
};

async function main() {
  const simular = process.argv.includes("--simular");
  const existentes = new Set(
    (await prisma.presetHabitat.findMany({ select: { nome: true } })).map((p) => p.nome),
  );

  for (const nome of ZONAS_DA_MATA) {
    const r = retangulo(POLIGONOS[nome]);
    const cantos = `SW (${r.lat_sw}, ${r.lng_sw}) | NE (${r.lat_ne}, ${r.lng_ne})`;

    if (existentes.has(nome)) {
      console.log(`= ${nome}: já cadastrada, mantida como está`);
      continue;
    }
    if (simular) {
      console.log(`+ ${nome}: seria cadastrada -> ${cantos}`);
      continue;
    }
    await prisma.presetHabitat.create({ data: { nome, retangulos: { create: [r] } } });
    console.log(`+ ${nome}: cadastrada -> ${cantos}`);
  }

  if (simular) console.log("\nSimulação: nada foi gravado. Rode sem --simular para gravar.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
