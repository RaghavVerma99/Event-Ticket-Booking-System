import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.js";

dotenv.config({ path: ["../.env", ".env"], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required to reset e2e DB");

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

async function main() {
  // Deterministic reset for Playwright. Order matters due to FKs.
  await prisma.booking.deleteMany({});
  await prisma.event.deleteMany({});
  await prisma.user.deleteMany({});

  const rounds = Number(process.env.BCRYPT_ROUNDS ?? "4");
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@example.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";
  const demoEmail = (process.env.DEMO_USER_EMAIL ?? "user@example.com").trim().toLowerCase();
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? "Password123!";

  await prisma.user.create({
    data: {
      name: "Admin",
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, rounds),
      role: "ADMIN",
    },
  });
  await prisma.user.create({
    data: {
      name: "Demo User",
      email: demoEmail,
      passwordHash: await bcrypt.hash(demoPassword, rounds),
      role: "USER",
    },
  });

  const now = Date.now();
  await prisma.event.createMany({
    data: [
      {
        code: "CONF-2027",
        name: "Product Summit 2027",
        venue: "Grand Hyatt, Mumbai",
        category: "conference",
        startsAt: new Date(now + 1000 * 60 * 60 * 24 * 30),
        price: 1500,
        seatsAvailable: 120,
      },
      {
        code: "MUSIC-101",
        name: "Indie Nights",
        venue: "Phoenix Arena, Bengaluru",
        category: "concert",
        startsAt: new Date(now + 1000 * 60 * 60 * 24 * 10),
        price: 999,
        seatsAvailable: 0,
      },
    ],
  });

  console.log("E2E database reset complete");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
