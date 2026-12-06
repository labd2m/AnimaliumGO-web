// Intermediário da API Directions do Google: o app pede a rota a pé ao servidor, e a chave
// da API fica só aqui (variável GOOGLE_API_KEY), sem aparecer no APK.
const URL_DIRECTIONS = "https://maps.googleapis.com/maps/api/directions/json";
const TEMPO_LIMITE_MS = 10_000;
// Respostas do Google que o app sabe tratar (ZERO_RESULTS = sem caminho a pé)
const STATUS_VALIDOS = ["OK", "ZERO_RESULTS"];

export class RotaError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// "lat,lng" → "lat,lng" normalizado, ou null se não for uma coordenada válida
export const lerCoordenada = (valor: unknown): string | null => {
  if (typeof valor !== "string") return null;
  const partes = valor.split(",");
  if (partes.length !== 2 || partes.some((p) => p.trim() === "")) return null;
  const [lat, lng] = partes.map(Number) as [number, number];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return `${lat},${lng}`;
};

export class RotaService {
  // Devolve o JSON do Google sem alterações, para o parser do app continuar o mesmo
  async rotaAPe(origem: unknown, destino: unknown) {
    const de = lerCoordenada(origem);
    const para = lerCoordenada(destino);
    if (!de || !para) throw new RotaError("Origem e destino devem estar no formato lat,lng.", 400);

    const chave = process.env.GOOGLE_API_KEY;
    if (!chave) throw new RotaError("Serviço de rotas não configurado.", 503);

    const url = `${URL_DIRECTIONS}?origin=${de}&destination=${para}&mode=walking&key=${chave}`;
    let corpo: any;
    try {
      const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
      corpo = await resposta.json();
    } catch {
      throw new RotaError("Não foi possível consultar o serviço de rotas.", 502);
    }

    if (!STATUS_VALIDOS.includes(corpo?.status)) {
      console.log(`Directions recusou a rota: ${corpo?.status}`);
      throw new RotaError("O serviço de rotas recusou a requisição.", 502);
    }
    return corpo;
  }
}
