const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const walletRoutes = require("./routes/wallet");
const transactionsRoutes = require("./routes/transactions");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST", "PUT", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({ message: "API de NachoWallet activa." });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/wallet", walletRoutes);
  app.use("/api/transactions", transactionsRoutes);

  app.use((err, _req, res, _next) => {
    console.error("Error no controlado:", err);
    res.status(500).json({ message: "Ocurrio un error interno en el servidor." });
  });

  return app;
}

module.exports = { createApp };
