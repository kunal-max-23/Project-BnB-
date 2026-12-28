const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const initData = require("./data.js");
const Listing = require("../model/listing.js");

async function seedListings() {
  try {
    await mongoose.connect(process.env.MONGO_URL, { dbName: "bnb" });
    if (await Listing.exists({})) {
      console.log("Listings already exist. Seed skipped.");
      return;
    }
    await Listing.insertMany(initData.data);
    console.log("Listings initialized.");
  } finally {
    await mongoose.disconnect();
  }
}

seedListings().catch((err) => {
  console.error("Seeding failed:", err.message);
  process.exitCode = 1;
});