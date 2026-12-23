require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

connectDB();
require("./checker")();

app.get("/", (req, res) => {
  res.send("Uptime server running");
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/monitors", require("./routes/monitors"));
app.use("/api/activity", require("./routes/activity"));

app.listen(3000, () => console.log("Server on port 3000"));