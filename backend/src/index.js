const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
  path: path.resolve(__dirname, "../.env"),
});
process.env.TZ ||= "Asia/Jakarta";

const express = require("express");
const logger = require("../middlewares/logger");
const auth = require("../middlewares/auth");
const { authExceptPublicGet } = auth;
const cors = require("cors");
const rdpsRoutes = require("./routes/rdps");
const loginRoutes = require("./routes/login");
const registscanRoutes = require("./routes/rgscan");
const usersRoutes = require("./routes/users");
const modelRoutes = require("./routes/model");
const lineRoutes = require("./routes/line");
const pinRoutes = require("./routes/pin");
const bomlistRoutes = require("./routes/bomlist");
const metaRoutes = require("./routes/meta");
const uphRoutes = require("./routes/uph");
const repairRoutes = require("./routes/repair");
const redis = require("./config/redis");
const prisma = require("../lib/prisma");
const { serializeWibTimestamps } = require("../lib/datetime");

const port = process.env.PORT;

// Berapa lama menunggu koneksi lama selesai saat shutdown sebelum keluar paksa
const SHUTDOWN_TIMEOUT_MS = 10000;

const getAllowedOrigins = () =>
  (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const createApp = (allowedOrigins = getAllowedOrigins()) => {
  const app = express();

  app.use(logger);
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => json(serializeWibTimestamps(body));
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser tools (Postman, curl).
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      allowedHeaders: [
        "Authorization",
        "Content-Type",
        "idregist",
        "iduser",
        "X-Requested-With",
        "Accept",
      ],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ limit: "5mb", extended: true }));

  // Foto hasil POST /model/upload disimpan di uploads/ dan disajikan apa
  // adanya. linkimage di DB berupa path relatif /uploads/...; frontend
  // me-prepend origin API saat dirender, jadi tidak perlu URL absolut di sini.
  app.use(
    "/uploads",
    express.static(path.join(__dirname, "../uploads")),
  );

  // Liveness: prosesnya hidup. Sengaja tidak menyentuh Postgres/Redis supaya
  // dependency yang mati tidak membuat supervisor me-restart proses ini.
  app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", uptime: Math.round(process.uptime()) });
  });

  // Readiness: Postgres & Redis benar-benar bisa dipakai. 503 kalau ada yang
  // mati, jadi pm2/nginx bisa berhenti mengirim request ke instance ini.
  app.get("/ready", async (req, res) => {
    const checks = { postgres: "ok", redis: "ok" };

    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      checks.postgres = "unavailable";
    }

    try {
      await redis.ping();
    } catch (error) {
      checks.redis = "unavailable";
    }

    const ready = checks.postgres === "ok" && checks.redis === "ok";
    res.status(ready ? 200 : 503).json({
      status: ready ? "ready" : "not ready",
      checks,
    });
  });

  app.use("/auth", loginRoutes);
  app.use("/users", auth, usersRoutes);
  app.use("/bomlist", auth, bomlistRoutes);
  app.use("/meta", auth, metaRoutes);
  app.use("/line", authExceptPublicGet("/"), lineRoutes);
  app.use("/model", auth, modelRoutes);
  app.use("/uph", auth, uphRoutes);
  app.use("/pin", auth, pinRoutes);
  app.use("/rdps", authExceptPublicGet("/dashboard"), rdpsRoutes);
  app.use("/registscan", auth, registscanRoutes);
  app.use("/repair", auth, repairRoutes);

  // Endpoint tidak dikenal dijawab JSON, bukan halaman HTML bawaan Express:
  // frontend memanggil res.json() sehingga HTML hanya menghasilkan SyntaxError.
  app.use((req, res) => {
    res.status(404).json({ error: "Not Found" });
  });

  // Penangkap terakhir untuk error yang tidak ditangani handler mana pun
  // (mis. body JSON rusak, payload kebesaran, atau async error di Express 5).
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Body bukan JSON yang valid" });
    }
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Payload terlalu besar" });
    }

    const status = Number(err.status || err.statusCode) || 500;

    if (status >= 500) {
      // detail hanya masuk log, tidak dikirim ke client
      console.error(
        "Unhandled error:",
        process.env.NODE_ENV === "production" ? err.message : err,
      );
      return res.status(500).json({ error: "Internal Server Error" });
    }

    return res.status(status).json({ error: err.message || "Bad Request" });
  });

  return app;
};

// Tutup HTTP, Prisma, lalu Redis saat supervisor meminta berhenti, supaya
// request yang sedang jalan tidak terputus di tengah.
const registerShutdown = (server) => {
  let shuttingDown = false;

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} diterima, menutup server...`);

    // jaring pengaman: jangan sampai proses menggantung karena koneksi nyangkut
    const forceExit = setTimeout(() => {
      console.error("Penutupan melebihi batas waktu, keluar paksa");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    try {
      const closed = new Promise((resolve) => server.close(resolve));
      // lepaskan koneksi keep-alive supaya server.close() tidak menunggu lama
      if (typeof server.closeAllConnections === "function") {
        server.closeAllConnections();
      }
      await closed;

      await prisma.$disconnect();
      if (redis.isOpen) await redis.quit();

      console.log("Server tertutup rapi");
      process.exit(0);
    } catch (error) {
      console.error("Gagal menutup dengan rapi:", error.message);
      process.exit(1);
    }
  };

  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, () => shutdown(signal));
  }
};

const startServer = async () => {
  try {
    await redis.connect();
    console.log("Redis connected");

    const server = createApp().listen(port, () => {
      console.log("API running on port", port);
    });

    registerShutdown(server);

    return server;
  } catch (err) {
    console.error("Fatal: Redis not available", err);
    return null;
  }
};

if (require.main === module) startServer();

module.exports = { createApp, getAllowedOrigins, startServer };
