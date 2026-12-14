import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createAuthMiddleware } from "./middleware/auth.js";
import { createAuthRouter } from "./routes/auth.js";
import { createDashboardRouter } from "./routes/dashboard.js";
import { createSessionRouter } from "./routes/sessions.js";
import { createStaffRouter } from "./routes/staff.js";
import { createTableRouter } from "./routes/tables.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(currentDirectory, "../public");

export function createApp({ prisma, jwtSecret, isProduction = false }) {
  if (!prisma) throw new Error("A Prisma client is required.");
  if (!jwtSecret) throw new Error("A JWT secret is required.");

  const app = express();
  const requireAuth = createAuthMiddleware(jwtSecret);
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth", createAuthRouter({ prisma, jwtSecret, requireAuth }));
  app.use("/api/dashboard", requireAuth, createDashboardRouter(prisma));
  app.use("/api/tables", requireAuth, createTableRouter(prisma));
  app.use("/api/staff", requireAuth, createStaffRouter(prisma));
  app.use("/api/sessions", requireAuth, createSessionRouter(prisma));

  app.use(express.static(publicDirectory));
  app.use((req, res, next) => {
    if (req.method === "GET" && req.accepts("html")) {
      return res.sendFile(path.join(publicDirectory, "index.html"));
    }
    return next();
  });

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, _next) => {
    if (error?.code === "P2002") {
      return res.status(409).json({ error: "A record with that unique value already exists." });
    }
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Record not found." });
    }
    if (error?.code === "P2003") {
      return res.status(409).json({ error: "This record is still referenced by another record." });
    }
    if (error?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (error?.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error(error);
    return res.status(error.status || 500).json({
      error: isProduction ? "An unexpected server error occurred." : error.message,
    });
  });

  return app;
}
