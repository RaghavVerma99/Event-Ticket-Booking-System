import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pingDb } from "./infrastructure/db.js";

const app = createApp({ dbPing: env.DATABASE_URL ? pingDb : undefined });

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

