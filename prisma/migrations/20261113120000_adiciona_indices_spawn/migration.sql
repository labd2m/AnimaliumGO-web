-- CreateIndex
CREATE INDEX "RetanguloEnvolvente_lat_sw_lat_ne_idx" ON "RetanguloEnvolvente"("lat_sw", "lat_ne");

-- CreateIndex
CREATE INDEX "ReportVGI_status_latitude_idx" ON "ReportVGI"("status", "latitude");
