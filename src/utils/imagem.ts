import sharp from "sharp";

// Reduz o peso da imagem antes de ir para o bucket do Supabase:
// corrige a rotação pelo EXIF, limita o MAIOR lado a `maxLado` (sem ampliar fotos pequenas)
// e regrava como JPEG qualidade 75. Uma foto de celular de ~4MB cai para ~150-300KB.
export async function comprimirImagem(buffer: Buffer, maxLado: number): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize({ width: maxLado, height: maxLado, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 75, mozjpeg: true })
    .toBuffer();
}
