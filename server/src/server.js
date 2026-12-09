import app from "./app.js";
import env, { validateEnv } from "./config/env.js";
import { connectDB, disconnectDB, isReplicaSetSupported } from "./config/db.js";

let server;

async function startServer() {
  validateEnv();
  await connectDB();

  console.log(
    `MongoDB connected (Replica set transactions: ${isReplicaSetSupported() ? "enabled" : "disabled"})`,
  );

  server = app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
