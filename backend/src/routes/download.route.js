import { Router } from "express";
import { download, getInfoFromLink } from "../controller/ytdownload.js";

const downloadRouter = Router();

// GET /api/info?url=...
downloadRouter.get("/info", getInfoFromLink);

// POST /api/download
downloadRouter.post("/download", download);

export default downloadRouter;
