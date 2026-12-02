import { describe, expect, it } from "vitest";
import { assertRequiredFields, toRectangles } from "../../src/utils/validation";
import { getVgiDelta } from "../../src/services/regrasAparicao";

describe("assertRequiredFields", () => {
  it("não lança erro quando todos os campos estão preenchidos", () => {
    expect(() => assertRequiredFields({ a: "x", b: "y" }, ["a", "b"])).not.toThrow();
  });

  it.each([undefined, null, "", "   "])("trata %j como ausente", (value) => {
    expect(() => assertRequiredFields({ a: value }, ["a"])).toThrow(
      "Campos obrigatórios ausentes: a",
    );
  });

  it("não trata 0 e false como ausentes", () => {
    expect(() => assertRequiredFields({ a: 0, b: false }, ["a", "b"])).not.toThrow();
  });

  it("lista TODOS os campos ausentes na mensagem", () => {
    expect(() => assertRequiredFields({ b: "ok" }, ["a", "b", "c"])).toThrow(
      "Campos obrigatórios ausentes: a, c",
    );
  });

  it("aceita data indefinida (body vazio)", () => {
    expect(() => assertRequiredFields(undefined, ["a"])).toThrow("a");
  });
});

describe("toRectangles", () => {
  const MSG = "retângulo inválido";

  it("converte [[sw],[ne]] para o formato das tabelas", () => {
    expect(toRectangles([[[1, 2], [3, 4]]], MSG)).toEqual([
      { lat_sw: 1, lng_sw: 2, lat_ne: 3, lng_ne: 4 },
    ]);
  });

  it.each([undefined, null, []])("retorna [] para %j", (value) => {
    expect(toRectangles(value, MSG)).toEqual([]);
  });

  it.each([
    ["sem ne", [[[1, 2]]]],
    ["coordenada null", [[[null, 2], [3, 4]]]],
    ["coordenada texto", [[["abc", 2], [3, 4]]]],
    ["coordenada NaN", [[[NaN, 2], [3, 4]]]],
    ["item nulo", [null]],
  ])("lança a mensagem informada quando %s", (_label, bounds) => {
    expect(() => toRectangles(bounds, MSG)).toThrow(MSG);
  });
});

describe("getVgiDelta", () => {
  it("usa 2500 m de meia-largura em latitude", () => {
    const { dLat, dLng } = getVgiDelta(0);
    expect(dLat).toBeCloseTo(2500 / 111320, 10);
    expect(dLng).toBeCloseTo(dLat, 10);
  });

  it("dLng cresce com a latitude (graus de longitude encolhem)", () => {
    const { dLat, dLng } = getVgiDelta(60);
    expect(dLng).toBeCloseTo(dLat * 2, 6);
  });
});
