import { Router } from "express";
import { cleanText, enumValue, optionalText } from "../utils.js";

const roles = ["MANAGER", "RECEPTIONIST", "ATTENDANT", "CLEANER", "OTHER"];
const shifts = ["MORNING", "EVENING", "NIGHT", "FLEXIBLE"];
const statuses = ["ACTIVE", "ON_LEAVE", "INACTIVE"];

export function createStaffRouter(prisma) {
  const router = Router();

  router.get("/", async (_req, res) => {
    const staff = await prisma.staffManagement.findMany({ orderBy: { fullName: "asc" } });
    return res.json({ staff });
  });

  router.post("/", async (req, res) => {
    const staff = await prisma.staffManagement.create({
      data: {
        staffCode: cleanText(req.body?.staffCode, "Staff code", { max: 30 }).toUpperCase(),
        fullName: cleanText(req.body?.fullName, "Full name", { max: 100 }),
        phone: cleanText(req.body?.phone, "Phone", { max: 30 }),
        email: optionalText(req.body?.email, "Email", 150)?.toLowerCase(),
        role: enumValue(req.body?.role || "ATTENDANT", roles, "Role"),
        shift: enumValue(req.body?.shift || "FLEXIBLE", shifts, "Shift"),
        status: enumValue(req.body?.status || "ACTIVE", statuses, "Status"),
      },
    });
    return res.status(201).json({ staff });
  });

  router.put("/:id", async (req, res) => {
    const data = {};
    for (const [field, label] of [["fullName", "Full name"], ["phone", "Phone"]]) {
      if (req.body?.[field] !== undefined) {
        data[field] = cleanText(req.body[field], label, { max: field === "fullName" ? 100 : 30 });
      }
    }
    if (req.body?.email !== undefined) {
      data.email = optionalText(req.body.email, "Email", 150)?.toLowerCase();
    }
    if (req.body?.role !== undefined) data.role = enumValue(req.body.role, roles, "Role");
    if (req.body?.shift !== undefined) data.shift = enumValue(req.body.shift, shifts, "Shift");
    if (req.body?.status !== undefined) data.status = enumValue(req.body.status, statuses, "Status");
    const staff = await prisma.staffManagement.update({ where: { id: req.params.id }, data });
    return res.json({ staff });
  });

  router.delete("/:id", async (req, res) => {
    await prisma.staffManagement.delete({ where: { id: req.params.id } });
    return res.status(204).send();
  });

  return router;
}
