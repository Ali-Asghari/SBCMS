import "dotenv/config";
import { createApp } from "./src/app.js";
import { config } from "./src/config.js";

if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL.");
}

const { prisma } = await import("./src/prisma.js");
const app = createApp({
  prisma,
  jwtSecret: config.jwtSecret,
  isProduction: config.nodeEnv === "production",
});

const server = app.listen(config.port, () => {
  console.log(`SBCMS server listening on http://localhost:${config.port}`);
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}