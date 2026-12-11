import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";

// Match the API/Prisma CLI: root .env first, then backend-local overrides.
dotenv.config({ path: ["../.env", ".env"], quiet: true });
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@example.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";
  const rounds = Number(process.env.BCRYPT_ROUNDS ?? "12");

  const passwordHash = await bcrypt.hash(adminPassword, rounds);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN" },
    create: {
      name: "Admin",
      email: adminEmail,
      passwordHash,
      role: "ADMIN",
    },
  });

  console.log(`Seeded admin: ${admin.email}`);

  if ((process.env.SEED_DEMO_DATA ?? "true").toLowerCase() === "true") {
    const demoEmail = (process.env.DEMO_USER_EMAIL ?? "user@example.com").trim().toLowerCase();
    const demoPassword = process.env.DEMO_USER_PASSWORD ?? "Password123!";
    const demoHash = await bcrypt.hash(demoPassword, rounds);

    await prisma.user.upsert({
      where: { email: demoEmail },
      update: {},
      create: {
        name: "Demo User",
        email: demoEmail,
        passwordHash: demoHash,
        role: "USER",
      },
    });

    const now = Date.now();
    const events = [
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
      {
        code: "SPORT-9",
        name: "City Marathon Expo",
        venue: "Jawaharlal Stadium, Delhi",
        category: "sports",
        startsAt: new Date(now - 1000 * 60 * 60 * 24 * 2),
        price: 250,
        seatsAvailable: 50,
      },
    ];

    for (const event of events) {
      await prisma.event.upsert({
        where: { code: event.code },
        update: {},
        create: event,
      });
    }

    console.log(`Seeded demo user (${demoEmail}) and ${events.length} events`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
