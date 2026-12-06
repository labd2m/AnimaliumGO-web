// Regras de horário e área das aparições, usadas pela validação da catalogação e pelos eventos.
// O sorteio em si roda no aplicativo Android (Model/SorteioDeAparicoes.java), que espelha
// estas mesmas regras: se mudar algo aqui, mude lá também.

// Raio do quadrado de influência de cada relato VGI aprovado.
// 2500 m => quadrado de 5 km de lado.
const VGI_RAIO_METROS = 2500;
const METROS_POR_GRAU_LAT = 111320;

// Meia-largura (em graus) do quadrado de influência de um relato VGI na latitude dada.
export const getVgiDelta = (lat: number) => {
  const dLat = VGI_RAIO_METROS / METROS_POR_GRAU_LAT;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return { dLat, dLng };
};

// Janelas em hora solar local
type Periodo = "Amanhecer" | "Dia" | "Entardecer" | "Noite";
export type Habito = "Diurno" | "Noturno" | "Crepuscular";

const HABITO_DO_PERIODO: Record<Periodo, Habito> = {
  Amanhecer: "Crepuscular",
  Dia: "Diurno",
  Entardecer: "Crepuscular",
  Noite: "Noturno",
};

// Tolerância da catalogação: quem viu o animal no fim de um período (ex.: 16h59, Dia) ainda
// consegue catalogá-lo logo depois da virada (17h01, Entardecer).
export const TOLERANCIA_CAPTURA_MINUTOS = 30;

// Hora solar local a partir do relógio do servidor (UTC), que o jogador não consegue alterar
export const horaSolar = (lng: number, agora: Date): number => {
  const horaUtc = agora.getUTCHours() + agora.getUTCMinutes() / 60;
  return (((horaUtc + lng / 15) % 24) + 24) % 24;
};

export const periodoDoDia = (hora: number): Periodo => {
  if (hora >= 5 && hora < 7) return "Amanhecer";
  if (hora >= 7 && hora < 17) return "Dia";
  if (hora >= 17 && hora < 19) return "Entardecer";
  return "Noite";
};

export const habitoDaHora = (hora: number): Habito => HABITO_DO_PERIODO[periodoDoDia(hora)];

// Aceita "Diurno/Noturno", "diurno, crepuscular", etc. (ignora maiúsculas e acentos)
export const temHabito = (habitoDoAnimal: string | null | undefined, habito: Habito): boolean => {
  const normalizado = (habitoDoAnimal || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return normalizado.includes(habito.toLowerCase());
};

// Hábitos aceitos na catalogação: o do período atual e o de TOLERANCIA_CAPTURA_MINUTOS atrás
export const habitosPermitidosNaCaptura = (lng: number, agora: Date): Habito[] => {
  const antes = new Date(agora.getTime() - TOLERANCIA_CAPTURA_MINUTOS * 60 * 1000);
  return [...new Set([habitoDaHora(horaSolar(lng, agora)), habitoDaHora(horaSolar(lng, antes))])];
};

// Taxa de aparição de uma espécie no evento, gravada como percentual do peso normal:
// 100 = 1× (sem aumento) até 10000 = 100×. O painel web (frontend/src/shared/lib/taxaAparicao.ts)
// e o app (SorteioDeAparicoes.java) usam os mesmos limites.
export const TAXA_APARICAO_MIN = 100;
export const TAXA_APARICAO_MAX = 10000;
