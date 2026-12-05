import sharp from "sharp";

// Reduz o peso da imagem antes de ir para o bucket do Supabase:
// corrige a rotação pelo EXIF e limita o maior lado a `maxLado` (sem ampliar fotos pequenas).
// - "jpeg" (padrão): fotos reais (VGI). Uma foto de celular de ~4MB cai para ~150-300KB.
// - "webp": imagens de espécie. Preserva o fundo transparente (o pin do mapa no app
//   depende disso); o JPEG não tem canal alfa e o sharp pintaria o fundo de preto.
export async function comprimirImagem(
  buffer: Buffer,
  maxLado: number,
  formato: "jpeg" | "webp" = "jpeg",
): Promise<Buffer> {
  const imagem = sharp(buffer)
    .rotate()
    .resize({ width: maxLado, height: maxLado, fit: "inside", withoutEnlargement: true });

  return formato === "webp"
    ? imagem.webp({ quality: 80 }).toBuffer()
    : imagem.jpeg({ quality: 75, mozjpeg: true }).toBuffer();
}
