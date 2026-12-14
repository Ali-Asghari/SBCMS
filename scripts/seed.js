import "dotenv/config";
import bcrypt from "bcryptjs";
import { config } from "../src/config.js";

if (!config.databaseUrl) {
  throw new Error("DATABASE_URL is required before running the seed.");
}
if (!config.adminUsername || !config.adminPassword || config.adminPassword.length < 8) {
  throw new Error("ADMIN_USERNAME and an ADMIN_PASSWORD of at least 8 characters are required.");
}

const { prisma } = await import("../src/prisma.js");
const username = config.adminUsername.trim().toLowerCase();
const passwordHash = await bcrypt.hash(config.adminPassword, 12);

await prisma.admin.upsert({
  where: { username },
  update: { passwordHash, fullName: "Club Administrator" },
  create: {
    username,
    passwordHash,
    fullName: "Club Administrator",
    role: "SUPER_ADMIN",
  },
});

for (const table of [
  { tableNumber: 1, tableName: "Snooker Table 1", tableType: "SNOOKER", hourlyRate: "10.00" },
  { tableNumber: 2, tableName: "Snooker Table 2", tableType: "SNOOKER", hourlyRate: "10.00" },
  { tableNumber: 3, tableName: "Billiards Table 1", tableType: "BILLIARDS", hourlyRate: "8.00" },
]) {
  await prisma.tableManagement.upsert({
    where: { tableNumber: table.tableNumber },
    update: {},
    create: table,
  });
}

for (const staff of [
  { staffCode: "STAFF-001", fullName: "Amina Rahimi", phone: "0700 000 001", role: "MANAGER", shift: "MORNING" },
  { staffCode: "STAFF-002", fullName: "Samira Noor", phone: "0700 000 002", role: "ATTENDANT", shift: "EVENING" },
]) {
  await prisma.staffManagement.upsert({
    where: { staffCode: staff.staffCode },
    update: {},
    create: staff,
  });
}

console.log(`Seed complete. Admin login: ${username}`);
await prisma.$disconnect();
