import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cleanText } from "../utils.js";

export function createAuthRouter({ prisma, jwtSecret, requireAuth }) {
  const router = Router();

  router.post("/login", async (req, res) => {
    const username = cleanText(req.body?.username, "Username", { max: 50 }).toLowerCase();
    const password = cleanText(req.body?.password, "Password", { min: 8, max: 200 });
    const admin = await prisma.admin.findUnique({ where: { username } });

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ error: "Username or password is incorrect." });
    }

    const token = jwt.sign(
      { username: admin.username, role: admin.role },
      jwtSecret,
      { subject: admin.id, expiresIn: "8h" },
    );
    return res.json({
      token,
      admin: { id: admin.id, username: admin.username, fullName: admin.fullName, role: admin.role },
    });
  });

  router.get("/me", requireAuth, async (req, res) => {
    const admin = await prisma.admin.findUnique({
      where: { id: req.admin.id },
      select: { id: true, username: true, fullName: true, role: true },
    });
    if (!admin) return res.status(404).json({ error: "Admin account not found." });
    return res.json({ admin });
  });

  return router;
}
