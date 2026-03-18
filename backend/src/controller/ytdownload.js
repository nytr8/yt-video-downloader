import ytDlpWrap from "yt-dlp-wrap";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import ffmpegPath from "ffmpeg-static";

const YTDlpWrap = ytDlpWrap.default || ytDlpWrap;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ytDlp = new YTDlpWrap(path.join(__dirname, "../../yt-dlp.exe"));
const downloadsDir = path.join(__dirname, "../../downloads");
const ffmpegLocation = ffmpegPath ? path.dirname(ffmpegPath) : null;

function findDownloadedFile(baseName) {
  const prefix = `${baseName}.`;
  const candidates = fs
    .readdirSync(downloadsDir)
    .filter((name) => name.startsWith(prefix) && !name.endsWith(".part"))
    .map((name) => ({
      name,
      path: path.join(downloadsDir, name),
      mtimeMs: fs.statSync(path.join(downloadsDir, name)).mtimeMs,
    }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return candidates[0]?.path || null;
}

// GET /api/info?url=...
export async function getInfoFromLink(req, res) {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: "URL is required" });

  try {
    const metadata = await ytDlp.getVideoInfo(url);

    const formats = metadata.formats
      .filter((f) => f.vcodec !== "none" || f.acodec !== "none")
      .map((f) => ({
        format_id: f.format_id,
        label: f.format_note || f.resolution || f.ext,
        ext: f.ext,
        resolution: f.resolution,
        filesize: f.filesize,
        type: f.vcodec === "none" ? "audio" : "video",
      }));

    const seen = new Set();
    const unique = formats.filter((f) => {
      if (seen.has(f.label)) return false;
      seen.add(f.label);
      return true;
    });

    res.json({
      title: metadata.title,
      thumbnail: metadata.thumbnail,
      formats: unique,
    });
  } catch (err) {
    res
      .status(500)
      .json({ error: "Failed to fetch info", details: err.message });
  }
}

// POST /api/download
export async function download(req, res) {
  const { url, format_id, type } = req.body;
  if (!url || !format_id)
    return res.status(400).json({ error: "url and format_id required" });

  fs.mkdirSync(downloadsDir, { recursive: true });
  const baseName = `download_${Date.now()}`;
  const outputTemplate = path.join(downloadsDir, `${baseName}.%(ext)s`);

  try {
    const args = [url, "-f", format_id];

    if (type === "audio") {
      args.push("-x", "--audio-format", "mp3");
    }

    if (ffmpegLocation) {
      args.push("--ffmpeg-location", ffmpegLocation);
    }

    args.push("-o", outputTemplate);

    await ytDlp.execPromise(args);
    const downloadedPath = findDownloadedFile(baseName);

    if (!downloadedPath) {
      return res.status(500).json({
        error: "Download failed",
        details: "Downloaded file could not be located on server.",
      });
    }

    const filename = path.basename(downloadedPath);
    res.download(downloadedPath, filename, (err) => {
      fs.unlink(downloadedPath, () => {});
      if (err && !res.headersSent) {
        res.status(500).json({
          error: "Download failed",
          details: "Failed while sending file to browser.",
        });
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Download failed", details: err.message });
  }
}
