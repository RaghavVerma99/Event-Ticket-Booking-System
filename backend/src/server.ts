import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pingDb, prisma } from "./infrastructure/db.js";
import { PrismaUserRepository } from "./infrastructure/repositories/prisma-user.repository.js";
import { PrismaEventRepository } from "./infrastructure/repositories/prisma-event.repository.js";
import { PrismaBookingRepository } from "./infrastructure/repositories/prisma-booking.repository.js";
import { BcryptHasher } from "./infrastructure/security/bcrypt.hasher.js";
import { JoseTokenService } from "./infrastructure/security/jose.token-service.js";

const hasDb = Boolean(env.DATABASE_URL);
if (!hasDb) {
  console.warn("DATABASE_URL is not set; API will start without database-backed routes.");
}

const app = createApp({
  dbPing: hasDb ? pingDb : undefined,
  userRepository: hasDb ? new PrismaUserRepository(prisma) : undefined,
  passwordHasher: new BcryptHasher(env.BCRYPT_ROUNDS),
  tokenService: new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN),
  eventRepository: hasDb ? new PrismaEventRepository(prisma) : undefined,
  bookingRepository: hasDb ? new PrismaBookingRepository(prisma) : undefined,
});

const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; shutting down gracefully...`);
  server.close(async () => {
    try {
      if (hasDb) await prisma.$disconnect();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  void shutdown("unhandledRejection");
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  void shutdown("uncaughtException");
});
