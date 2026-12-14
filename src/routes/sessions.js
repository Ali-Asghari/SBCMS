import { Router } from "express";
import { cleanText, optionalText, positiveNumber, requireDate } from "../utils.js";

export function createSessionRouter(prisma) {
  const router = Router();

  router.get("/", async (req, res) => {
    const status = req.query.status;
    const where = status ? { status } : {};
    const sessions = await prisma.tableSessionManagement.findMany({
      where,
      include: {
        table: { select: { id: true, tableNumber: true, tableName: true } },
        staff: { select: { id: true, staffCode: true, fullName: true } },
      },
      orderBy: { startAt: "desc" },
    });
    return res.json({ sessions });
  });

  router.post("/", async (req, res) => {
    const tableId = cleanText(req.body?.tableId, "Table", { max: 100 });
    const staffId = cleanText(req.body?.staffId, "Staff", { max: 100 });
    const hourlyRate = positiveNumber(req.body?.hourlyRate, "Hourly rate");
    const notes = optionalText(req.body?.notes, "Notes", 500);

    const session = await prisma.$transaction(async (tx) => {
      const table = await tx.tableManagement.findUnique({ where: { id: tableId } });
      if (!table) throw Object.assign(new Error("Table not found."), { status: 404 });
      if (!table.isActive || table.status !== "AVAILABLE") {
        throw Object.assign(new Error("The selected table is not available."), { status: 409 });
      }

      const staff = await tx.staffManagement.findUnique({ where: { id: staffId } });
      if (!staff) throw Object.assign(new Error("Staff member not found."), { status: 404 });
      if (staff.status !== "ACTIVE") {
        throw Object.assign(new Error("The selected staff member is not active."), { status: 409 });
      }

      const activeSession = await tx.tableSessionManagement.findFirst({
        where: { tableId, status: "ACTIVE" },
      });
      if (activeSession) {
        throw Object.assign(new Error("This table already has an active session."), { status: 409 });
      }

      const created = await tx.tableSessionManagement.create({
        data: {
          tableId,
          staffId,
          hourlyRate: hourlyRate.toFixed(2),
          notes,
          status: "ACTIVE",
        },
      });
      await tx.tableManagement.update({
        where: { id: tableId },
        data: { status: "OCCUPIED" },
      });
      return created;
    });

    return res.status(201).json({ session });
  });

  router.patch("/:id/close", async (req, res) => {
    const endAt = req.body?.endAt ? requireDate(req.body.endAt, "End time") : new Date();
    const session = await prisma.$transaction(async (tx) => {
      const existing = await tx.tableSessionManagement.findUnique({
        where: { id: req.params.id },
      });
      if (!existing) throw Object.assign(new Error("Session not found."), { status: 404 });
      if (existing.status !== "ACTIVE") {
        throw Object.assign(new Error("Only active sessions can be closed."), { status: 409 });
      }
      if (endAt <= existing.startAt) {
        throw Object.assign(new Error("End time must be after the session start time."), { status: 400 });
      }

      const durationMinutes = Math.ceil((endAt - existing.startAt) / 60000);
      const hours = durationMinutes / 60;
      const totalAmount = (Number(existing.hourlyRate) * hours).toFixed(2);
      const updated = await tx.tableSessionManagement.update({
        where: { id: existing.id },
        data: {
          endAt,
          durationMinutes,
          totalAmount,
          status: "COMPLETED",
        },
      });
      await tx.tableManagement.update({
        where: { id: existing.tableId },
        data: { status: "AVAILABLE" },
      });
      return updated;
    });

    return res.json({ session });
  });

  return router;
}
