import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../src/app.js";

const passwordHash = await bcrypt.hash("test-password", 4);
const admin = {
  id: "admin-1",
  username: "admin",
  fullName: "Test Admin",
  role: "ADMIN",
  passwordHash,
};

const prisma = {
  admin: {
    findUnique: async ({ where }) => where.username === "admin" || where.id === "admin-1" ? admin : null,
  },
  tableManagement: {
    count: async () => 3,
    create: async ({ data }) => ({ id: "table-1", isActive: true, ...data }),
  },
  staffManagement: {
    count: async () => 2,
  },
  tableSessionManagement: {
    count: async () => 1,
    aggregate: async () => ({ _sum: { totalAmount: 25 } }),
  },
};

const app = createApp({ prisma, jwtSecret: "test-secret", isProduction: false });

test("health endpoint responds", async () => {
  const response = await request(app).get("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

test("login returns a JWT and dashboard requires authentication", async () => {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ username: "admin", password: "test-password" });

  assert.equal(login.status, 200);
  assert.equal(typeof login.body.token, "string");
  assert.equal(login.body.admin.username, "admin");

  const unauthorized = await request(app).get("/api/dashboard");
  assert.equal(unauthorized.status, 401);

  const dashboard = await request(app)
    .get("/api/dashboard")
    .set("Authorization", `Bearer ${login.body.token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.summary.totalTables, 3);
  assert.equal(dashboard.body.summary.todayRevenue, 25);
});

test("protected table creation validates input and creates valid records", async () => {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ username: "admin", password: "test-password" });
  const auth = `Bearer ${login.body.token}`;

  const invalid = await request(app)
    .post("/api/tables")
    .set("Authorization", auth)
    .send({ tableNumber: 0, tableName: "Bad", hourlyRate: 10 });
  assert.equal(invalid.status, 400);

  const valid = await request(app)
    .post("/api/tables")
    .set("Authorization", auth)
    .send({ tableNumber: 4, tableName: "Table 4", tableType: "SNOOKER", hourlyRate: 12 });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.table.tableName, "Table 4");
});

test("frontend index is served", async () => {
  const response = await request(app).get("/");
  assert.equal(response.status, 200);
  assert.match(response.text, /SBCMS/);
});
