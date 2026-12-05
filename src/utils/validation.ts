// Validações simples e reutilizáveis para barrar requisições incompletas
// antes que cheguem ao Prisma.

const isMissing = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

// Lança um erro listando todos os campos obrigatórios ausentes ou vazios.
export const assertRequiredFields = (data: any, fields: readonly string[]) => {
  const missing = fields.filter((field) => isMissing(data?.[field]));

  if (missing.length > 0) {
    throw new Error(`Campos obrigatórios ausentes: ${missing.join(", ")}`);
  }
};

// Converte [[lat_sw, lng_sw], [lat_ne, lng_ne]] para o formato das tabelas de retângulos.
export const toRectangles = (bounds: any, errorMessage: string) => {
  if (!bounds || !Array.isArray(bounds)) return [];

  return bounds.map((box: any) => {
    const sw = box?.[0];
    const ne = box?.[1];
    const coords = [sw?.[0], sw?.[1], ne?.[0], ne?.[1]];

    if (!coords.every((c) => typeof c === "number" && Number.isFinite(c))) {
      throw new Error(errorMessage);
    }

    return {
      lat_sw: sw[0] as number,
      lng_sw: sw[1] as number,
      lat_ne: ne[0] as number,
      lng_ne: ne[1] as number,
    };
  });
};

// Regra única de senha (cadastro e troca). Mesma regra exibida no site e no app.
const PASSWORD_RULES: { test: (s: string) => boolean; label: string }[] = [
  { test: (s) => s.length >= 8, label: "pelo menos 8 caracteres" },
  { test: (s) => /[A-Z]/.test(s) && /[a-z]/.test(s), label: "letras maiúsculas e minúsculas" },
  { test: (s) => /[0-9]/.test(s), label: "pelo menos um número" },
  { test: (s) => /[^A-Za-z0-9]/.test(s), label: "pelo menos um caractere especial" },
];

// Retorna null se a senha for válida, ou uma mensagem dizendo o que falta.
export const validatePassword = (senha: unknown): string | null => {
  if (typeof senha !== "string") return "Senha inválida.";
  const faltando = PASSWORD_RULES.filter((r) => !r.test(senha)).map((r) => r.label);
  if (faltando.length === 0) return null;
  return `A senha precisa ter: ${faltando.join(", ")}.`;
};
