const mongoose = require("mongoose");

/**
 * Connect to MongoDB using MONGO_URI from environment variables.
 * Exits the process on initial connection failure so misconfigurations fail fast.
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI environment variable is not defined.");
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
