const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect("mongodb://localhost:27017/uptimedb");
    console.log("MongoDB connected");
  } catch (err) {
    console.log("DB error:", err.message);
  }
};

module.exports = connectDB;