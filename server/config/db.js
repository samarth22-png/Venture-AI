const mongoose = require("mongoose");

let mongoServer;

const connectDB = async () => {
  try {
    let uri = process.env.MONGO_URI;

    // If MONGO_URI is not set or still a placeholder, use in-memory MongoDB
    if (!uri || uri.includes("<username>") || uri.includes("<password>") || uri.includes("<cluster>")) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("MONGO_URI is not configured. Database connection failed.");
      }
      console.log("⚠️  No valid MONGO_URI found. Starting in-memory MongoDB...");
      const { MongoMemoryServer } = require("mongodb-memory-server");
      mongoServer = await MongoMemoryServer.create();
      uri = mongoServer.getUri();
      console.log("📦 In-memory MongoDB started successfully");
    }

    const conn = await mongoose.connect(uri);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

// Graceful shutdown
const disconnectDB = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
};

module.exports = { connectDB, disconnectDB };
