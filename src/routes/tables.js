import { Router } from "express";
import { cleanText, enumValue, positiveInteger, positiveNumber } from "../utils.js";

const tableTypes = ["SNOOKER", "BILLIARDS"];
const tableStatuses = ["AVAILABLE", "OCCUPIED", "OUT_OF_SERVICE"];

export function createTableRouter(prisma) {
  const router = Router();

  router.get("/", async (req, res) => {
    const where = {};
    if (req.query.status) {
      where.status = enumValue(req.query.status, tableStatuses, "Status");
    }
    const tables = await prisma.tableManagement.findMany({
      where,
      orderBy: { tableNumber: "asc" },
    });
    return res.json({ tables });
  });

  router.post("/", async (req, res) => {
    const table = await prisma.tableManagement.create({
      data: {
        tableNumber: positiveInteger(req.body?.tableNumber, "Table number"),
        tableName: cleanText(req.body?.tableName, "Table name", { max: 80 }),
        tableType: enumValue(req.body?.tableType || "SNOOKER", tableTypes, "Table type"),
        hourlyRate: positiveNumber(req.body?.hourlyRate, "Hourly rate").toFixed(2),
        status: enumValue(req.body?.status || "AVAILABLE", tableStatuses, "Status"),
      },
    });
    return res.status(201).json({ table });
  });

  router.put("/:id", async (req, res) => {
    const data = {};
    if (req.body?.tableName !== undefined) {
      data.tableName = cleanText(req.body.tableName, "Table name", { max: 80 });
    }
    if (req.body?.tableType !== undefined) {
      data.tableType = enumValue(req.body.tableType, tableTypes, "Table type");
    }
    if (req.body?.hourlyRate !== undefined) {
      data.hourlyRate = positiveNumber(req.body.hourlyRate, "Hourly rate").toFixed(2);
    }
    if (req.body?.status !== undefined) {
      data.status = enumValue(req.body.status, tableStatuses, "Status");
    }
    if (req.body?.isActive !== undefined) {
      if (typeof req.body.isActive !== "boolean") {
        return res.status(400).json({ error: "isActive must be a boolean." });
      }
      data.isActive = req.body.isActive;
    }
    const table = await prisma.tableManagement.update({ where: { id: req.params.id }, data });
    return res.json({ table });
  });

  router.delete("/:id", async (req, res) => {
    await prisma.tableManagement.delete({ where: { id: req.params.id } });
    return res.status(204).send();
  });

  return router;
}
