import "dotenv/config";

async function main() {
  // Seed will be implemented after auth/event services exist.
  console.log("Seed: no-op (implement in auth/events slice).");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
