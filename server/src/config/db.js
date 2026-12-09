import mongoose from "mongoose";
import env from "./env.js";

let replicaSetSupported = false;

export async function connectDB(uri = env.mongoUri) {
  if (!uri) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  mongoose.set("strictQuery", true);

  try {
    console.log("Connecting to MongoDB...");

    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      autoIndex: true,
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);

    try {
      const admin = conn.connection.db.admin();
      const hello = await admin.command({ hello: 1 });

      replicaSetSupported = Boolean(
        hello?.setName || hello?.msg === "isdbgrid",
      );

      console.log("Replica set supported:", replicaSetSupported);
    } catch (error) {
      replicaSetSupported = false;
      console.warn("Replica set detection failed:", error.message);
    }

    return conn;
  } catch (error) {
    replicaSetSupported = false;

    console.error("MongoDB Connection Failed!");
    console.error("Error:", error.message);

    throw error;
  }
}

export function isReplicaSetSupported() {
  return replicaSetSupported;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  replicaSetSupported = false;
}
