import express from "express";
import downloadRouter from "./routes/download.route.js";
import cors from "cors";
const app = express();
app.use(express.json());
app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);
app.use("/api", downloadRouter);

export default app;
