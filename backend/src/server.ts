import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pingDb, prisma } from "./infrastructure/db.js";
import { PrismaUserRepository } from "./infrastructure/repositories/prisma-user.repository.js";
import { PrismaEventRepository } from "./infrastructure/repositories/prisma-event.repository.js";
import { PrismaBookingRepository } from "./infrastructure/repositories/prisma-booking.repository.js";
import { BcryptHasher } from "./infrastructure/security/bcrypt.hasher.js";
import { JoseTokenService } from "./infrastructure/security/jose.token-service.js";

const hasDb = Boolean(env.DATABASE_URL);

const app = createApp({
  dbPing: hasDb ? pingDb : undefined,
  userRepository: hasDb ? new PrismaUserRepository(prisma) : undefined,
  passwordHasher: new BcryptHasher(env.BCRYPT_ROUNDS),
  tokenService: new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN),
  eventRepository: hasDb ? new PrismaEventRepository(prisma) : undefined,
  bookingRepository: hasDb ? new PrismaBookingRepository(prisma) : undefined,
});

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});


