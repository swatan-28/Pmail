import "dotenv/config";
import express from "express";
import {analyzeRouter} from "./routes/analyze.js";

const app = express();

app.use(express.json({ limit: "256kb" }));

app.get("/", (req, res) => {
    res.send("Email Priority Backend is running");
});

app.use("/api/analyze", analyzeRouter);

const PORT = process.env.PORT || 3000;

app.listen(PORT, "127.0.0.1", () => {
    console.log(`Server running on port ${PORT}`);
});