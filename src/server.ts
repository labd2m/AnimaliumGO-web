import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { authRoutes } from "./routes/authRoutes";
import { userRoutes } from "./routes/userRoutes";
import { eventRoutes } from "./routes/eventRoutes";
import { animalRoutes } from "./routes/animalRoutes";
import { reportVgiRoutes } from "./routes/reportVgiRoutes";
import { presetRoutes } from "./routes/presetRoutes";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3333;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "online" });
});

app.use("/api/auth", authRoutes);
app.use("/api/usuarios", userRoutes);
app.use("/api/eventos", eventRoutes);
app.use("/api/animais", animalRoutes);
app.use("/api/vgi", reportVgiRoutes);
app.use("/api/presets", presetRoutes);

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
