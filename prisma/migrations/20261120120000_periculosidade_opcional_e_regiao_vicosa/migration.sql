-- Periculosidade passa a ser opcional (a planilha de entrada não traz esse dado)
ALTER TABLE "Animal" ALTER COLUMN "periculosidade" DROP NOT NULL;

-- Região padrão "Viçosa": a importação liga a ela os animais cuja Localização for "Viçosa".
-- Retângulo envolvente em 2 pontos: SW (lat/lng mínimos) e NE (lat/lng máximos).
INSERT INTO "PresetHabitat" ("nome") VALUES ('Viçosa') ON CONFLICT ("nome") DO NOTHING;

INSERT INTO "RetanguloPreset" ("idPreset", "lat_sw", "lng_sw", "lat_ne", "lng_ne")
SELECT p."idPreset", -20.986025, -43.6186251, -20.588964590104325, -42.5228447
FROM "PresetHabitat" p
WHERE p."nome" = 'Viçosa'
  AND NOT EXISTS (SELECT 1 FROM "RetanguloPreset" r WHERE r."idPreset" = p."idPreset");
