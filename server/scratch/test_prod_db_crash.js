process.env.NODE_ENV = "production";
process.env.MONGO_URI = "mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ventureai?retryWrites=true&w=majority";

const { connectDB } = require("../config/db");

console.log("Starting production database connection test...");
connectDB()
  .then(() => {
    console.error("❌ FAILURE: connectDB resolved successfully. It should have crashed!");
    process.exit(1);
  })
  .catch((err) => {
    console.log("✅ SUCCESS: Database initialization correctly crashed with error:");
    console.log(`   Message: "${err.message}"`);
    process.exit(0);
  });
