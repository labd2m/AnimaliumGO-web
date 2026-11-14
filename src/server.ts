import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { authRoutes } from "./routes/authRoutes";
import { userRoutes } from "./routes/userRoutes";
import { eventRoutes } from "./routes/eventRoutes";
import { animalRoutes } from "./routes/animalRoutes";
import { reportVgiRoutes } from "./routes/reportVgiRoutes";
import { presetRoutes } from "./routes/presetRoutes";
import { captureRoutes } from "./routes/captureRoutes";
import { spawnRoutes } from "./routes/spawnRoutes";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3333;

const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    optionsSuccessStatus: 204,
  })
);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "online" });
});

app.use("/api/auth", authRoutes);
app.use("/api/usuarios", userRoutes);
app.use("/api/eventos", eventRoutes);
app.use("/api/animais", animalRoutes);
app.use("/api/vgi", reportVgiRoutes);
app.use("/api/presets", presetRoutes);
app.use("/api/capturas", captureRoutes);
app.use("/api/spawn", spawnRoutes);

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
