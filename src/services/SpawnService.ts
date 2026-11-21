import { Animal } from "@prisma/client";
import { SpawnRepository } from "../repositories/SpawnRepository";

// Configuração do spawn
// Raio do quadrado de influência de cada relato VGI aprovado.
// 2500 m => quadrado de 5 km de lado. 
const VGI_RAIO_METROS = 2500;
const METROS_POR_GRAU_LAT = 111320;
export const MAX_QUANTIDADE = 10;

// Meia-largura (em graus) do quadrado de influência de um relato VGI na latitude dada.
// Usado pelo spawn e pela validação da captura, para que ambos usem a mesma área.
export const getVgiDelta = (lat: number) => {
  const dLat = VGI_RAIO_METROS / METROS_POR_GRAU_LAT;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return { dLat, dLng };
};

// Janelas em hora solar local
type Periodo = "Amanhecer" | "Dia" | "Entardecer" | "Noite";
type Habito = "Diurno" | "Noturno" | "Crepuscular";

const HABITO_DO_PERIODO: Record<Periodo, Habito> = {
  Amanhecer: "Crepuscular",
  Dia: "Diurno",
  Entardecer: "Crepuscular",
  Noite: "Noturno",
};

// Urna do sorteio: idAnimal -> animal + quantidade de tickets
type Urna = Map<number, { animal: Animal; tickets: number }>;

const log = (msg: string) => console.log(`[SPAWN] ${msg}`);

// Com SPAWN_LOG_DETALHADO=true, o spawn também lista os animais/relatos REJEITADOS e o
// motivo (consultas extras só para log). Desligado por padrão: gera muito texto em produção.
const logDetalhado = () => process.env.SPAWN_LOG_DETALHADO === "true";

// Distância aproximada em metros (suficiente para log; mesma escala do getVgiDelta)
const distanciaMetros = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const dy = (lat2 - lat1) * METROS_POR_GRAU_LAT;
  const dx = (lng2 - lng1) * METROS_POR_GRAU_LAT * Math.cos((lat1 * Math.PI) / 180);
  return Math.sqrt(dx * dx + dy * dy);
};

export class SpawnService {
  private repository = new SpawnRepository();

  async sortearAnimais(
    lat: number,
    lng: number,
    quantidade: number,
    horaManual?: number,
  ): Promise<Animal[]> {
    const hora = horaManual ?? this.horaSolar(lng, new Date());
    const periodo = this.periodoDoDia(hora);
    const habito = HABITO_DO_PERIODO[periodo];
    log(
      `Entrada: lat=${lat} lng=${lng} | hora solar=${hora.toFixed(2)}` +
        `${horaManual !== undefined ? " (manual)" : ""} | período=${periodo} -> exige ${habito}`,
    );

    const urna: Urna = new Map();
    await this.adicionarHabitat(urna, lat, lng);
    await this.adicionarVgi(urna, lat, lng);
    this.filtrarPorHabito(urna, habito);
    // FUTURO: this.aplicarBonusClima(urna, clima) — multiplicar/filtrar tickets conforme o clima

    return this.sortear(urna, quantidade);
  }

  // Camada 1: habitats oficiais — 1 ticket por animal, sem duplicação
  private async adicionarHabitat(urna: Urna, lat: number, lng: number) {
    const animais = await this.repository.findAnimaisNoHabitat(lat, lng);
    for (const animal of animais) {
      urna.set(animal.idAnimal, { animal, tickets: 1 });
    }
    log(
      `Região - puxados: ${animais.length} animal(is) com o ponto dentro do retângulo -> ` +
        `${this.descrever(urna) || "nenhum"}`,
    );

    if (logDetalhado()) {
      const fora = await this.repository.findAnimaisForaDoHabitat(lat, lng);
      const motivos = fora.map((a) =>
        a._count.retangulos === 0
          ? `${a.nomePopular}(sem retângulo cadastrado)`
          : `${a.nomePopular}(ponto fora dos ${a._count.retangulos} retângulo(s))`,
      );
      log(`Região - rejeitados (${fora.length}): ${motivos.join(", ") || "nenhum"}`);
    }
  }

  // Camada 2: VGI — +1 ticket por relato aprovado (com duplicação)
  private async adicionarVgi(urna: Urna, lat: number, lng: number) {
    const { dLat, dLng } = getVgiDelta(lat);
    const relatos = await this.repository.findRelatosVgiProximos(
      lat,
      lng,
      dLat,
      dLng,
    );

    const puxados: string[] = [];
    for (const relato of relatos) {
      const entrada = urna.get(relato.idAnimalSugerido) ?? {
        animal: relato.animal,
        tickets: 0,
      };
      entrada.tickets++;
      urna.set(relato.idAnimalSugerido, entrada);
      const km = distanciaMetros(lat, lng, relato.latitude, relato.longitude) / 1000;
      puxados.push(
        `${relato.animal.nomePopular}(+1, relato #${relato.idReport} aprovado a ${km.toFixed(1)} km)`,
      );
    }

    log(
      `VGI - puxados: ${relatos.length} relato(s) aprovado(s) no raio de ${VGI_RAIO_METROS} m -> ` +
        `${puxados.join(", ") || "nenhum"}`,
    );

    if (logDetalhado()) {
      const naoAprovados = await this.repository.findRelatosVgiNaoAprovadosProximos(
        lat,
        lng,
        dLat,
        dLng,
      );
      const motivos = naoAprovados.map(
        (r) => `${r.animal.nomePopular}(relato #${r.idReport} com status=${r.status})`,
      );
      log(
        `VGI - rejeitados no raio (${naoAprovados.length}): ${motivos.join(", ") || "nenhum"}`,
      );

      const aprovadosForaDoRaio =
        (await this.repository.countRelatosVgiAprovados()) - relatos.length;
      log(
        `VGI - rejeitados por distância: ${aprovadosForaDoRaio} relato(s) aprovado(s) ` +
          `fora do raio de ${VGI_RAIO_METROS} m`,
      );
    }
  }

  // Filtro: mantém só animais com a tag de hábito do período atual
  private filtrarPorHabito(urna: Urna, habito: Habito) {
    log(`Urna antes do filtro: ${this.descrever(urna) || "vazia"}`);

    const removidos: string[] = [];
    for (const [id, { animal }] of urna) {
      if (!this.temHabito(animal, habito)) {
        removidos.push(
          `${animal.nomePopular}[${animal.habito || "sem hábito"}]`,
        );
        urna.delete(id);
      }
    }

    log(
      `Hábito - rejeitados por não serem ${habito} neste horário: ${removidos.join(", ") || "nenhum"}`,
    );
    log(
      `Urna final: ${this.descrever(urna) || "vazia"} | total de tickets=${this.totalTickets(urna)}`,
    );
  }

  // Sorteio ponderado pelos tickets, com reposição
  private sortear(urna: Urna, quantidade: number): Animal[] {
    const entradas = [...urna.values()];
    const total = this.totalTickets(urna);
    if (total === 0) {
      log("Urna vazia: nenhum animal sorteado.");
      return [];
    }

    const sorteados: Animal[] = [];
    for (let i = 0; i < quantidade; i++) {
      let r = Math.random() * total;
      const escolhido =
        entradas.find((e) => (r -= e.tickets) < 0) ??
        entradas[entradas.length - 1]!;
      sorteados.push(escolhido.animal);
    }

    log(
      `Sorteados (${quantidade}): ${sorteados.map((a) => a.nomePopular).join(", ")}`,
    );
    return sorteados;
  }

  // Hora solar local a partir do relógio do servidor (UTC) — o jogador não consegue alterar
  private horaSolar(lng: number, agora: Date): number {
    const horaUtc = agora.getUTCHours() + agora.getUTCMinutes() / 60;
    return (((horaUtc + lng / 15) % 24) + 24) % 24;
  }

  private periodoDoDia(hora: number): Periodo {
    if (hora >= 5 && hora < 7) return "Amanhecer";
    if (hora >= 7 && hora < 17) return "Dia";
    if (hora >= 17 && hora < 19) return "Entardecer";
    return "Noite";
  }

  // Aceita "Diurno/Noturno", "diurno, crepuscular", etc. (ignora maiúsculas e acentos)
  private temHabito(animal: Animal, habito: Habito): boolean {
    const normalizado = (animal.habito || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
    return normalizado.includes(habito.toLowerCase());
  }

  private totalTickets(urna: Urna): number {
    let total = 0;
    for (const { tickets } of urna.values()) total += tickets;
    return total;
  }

  private descrever(urna: Urna): string {
    return [...urna.values()]
      .map((e) => `${e.animal.nomePopular}(${e.tickets})`)
      .join(", ");
  }
}
