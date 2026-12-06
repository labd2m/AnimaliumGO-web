import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

// O setup mocka utils/imagem para os outros testes; aqui usamos a implementação real
const { comprimirImagem } = await vi.importActual<typeof import("../../src/utils/imagem")>(
  "../../src/utils/imagem",
);

const gerarPng = (largura: number, altura: number) =>
  sharp({
    create: { width: largura, height: altura, channels: 3, background: { r: 20, g: 120, b: 60 } },
  })
    .png()
    .toBuffer();

describe("comprimirImagem", () => {
  it("limita o maior lado e converte para JPEG", async () => {
    const saida = await comprimirImagem(await gerarPng(3000, 1500), 1024);
    const meta = await sharp(saida).metadata();

    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(1024);
    expect(meta.height).toBe(512);
  });

  it("não amplia imagens pequenas", async () => {
    const saida = await comprimirImagem(await gerarPng(300, 200), 1024);
    const meta = await sharp(saida).metadata();

    expect(meta.width).toBe(300);
    expect(meta.height).toBe(200);
  });

  it("em 'webp' preserva o fundo transparente (pin do mapa no app)", async () => {
    const pngTransparente = await sharp({
      create: { width: 2000, height: 1000, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();

    const saida = await comprimirImagem(pngTransparente, 1024, "webp");
    const meta = await sharp(saida).metadata();
    const { data } = await sharp(saida).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

    expect(meta.format).toBe("webp");
    expect(meta.hasAlpha).toBe(true);
    expect(meta.width).toBe(1024);
    expect(data[3]).toBe(0); // 1º pixel continua totalmente transparente (não virou preto)
  });

  it("rejeita arquivo que não é imagem", async () => {
    await expect(comprimirImagem(Buffer.from("texto"), 1024)).rejects.toThrow();
  });
});
