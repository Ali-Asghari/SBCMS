import { Router } from "express";

export function createDashboardRouter(prisma) {
  const router = Router();

  router.get("/", async (_req, res) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [totalTables, availableTables, occupiedTables, activeStaff, activeSessions, revenue] =
      await Promise.all([
        prisma.tableManagement.count({ where: { isActive: true } }),
        prisma.tableManagement.count({ where: { isActive: true, status: "AVAILABLE" } }),
        prisma.tableManagement.count({ where: { isActive: true, status: "OCCUPIED" } }),
        prisma.staffManagement.count({ where: { status: "ACTIVE" } }),
        prisma.tableSessionManagement.count({ where: { status: "ACTIVE" } }),
        prisma.tableSessionManagement.aggregate({
          where: { status: "COMPLETED", endAt: { gte: startOfToday } },
          _sum: { totalAmount: true },
        }),
      ]);

    return res.json({
      summary: {
        totalTables,
        availableTables,
        occupiedTables,
        activeStaff,
        activeSessions,
        todayRevenue: Number(revenue._sum.totalAmount || 0),
      },
    });
  });

  return router;
}
