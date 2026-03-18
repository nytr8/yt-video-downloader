import { useState } from "react";
import axios from "axios";

const App = () => {
  const API = "http://localhost:5000/api";
  const [url, setUrl] = useState("");
  const [videoInfo, setVideoInfo] = useState(null);
  const [selectedFormat, setSelectedFormat] = useState(null);
  const [downloadType, setDownloadType] = useState("video");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const fetchInfo = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setVideoInfo(null);
    try {
      const { data } = await axios.get(`${API}/info`, { params: { url } });
      setVideoInfo(data);
      // Default: best video format
      const first =
        data.formats.find((f) => f.type === "video") || data.formats[0];
      setSelectedFormat(first?.format_id);
    } catch (e) {
      setError(e.response?.data?.error || "Failed to fetch video info");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!selectedFormat) return;
    setDownloading(true);
    setError("");
    try {
      const response = await axios.post(
        `${API}/download`,
        { url, format_id: selectedFormat, type: downloadType },
        { responseType: "blob" },
      );
      const ext = downloadType === "audio" ? "mp3" : "mp4";
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${videoInfo?.title || "video"}.${ext}`;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
    } catch (e) {
      let details = e.response?.data?.details || e.response?.data?.error;

      if (!details && e.response?.data instanceof Blob) {
        try {
          const text = await e.response.data.text();
          const parsed = JSON.parse(text);
          details = parsed?.details || parsed?.error;
        } catch {
          // Ignore parse failures and keep generic error fallback.
        }
      }

      setError(details ? `Download failed: ${details}` : "Download failed.");
    } finally {
      setDownloading(false);
    }
  };

  const filteredFormats =
    videoInfo?.formats.filter((f) => f.type === downloadType) || [];

  return (
    <div className="app">
      <h1>YT Downloader</h1>
      <p className="subtitle">Download YouTube videos & MP3s</p>

      {/* URL Input */}
      <div className="input-row">
        <input
          type="text"
          placeholder="Paste YouTube URL here..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && fetchInfo()}
        />
        <button onClick={fetchInfo} disabled={loading}>
          {loading ? "Loading..." : "Fetch"}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {/* Video Info Card */}
      {videoInfo && (
        <div className="card">
          <img src={videoInfo.thumbnail} alt={videoInfo.title} />
          <div className="card-info">
            <h2>{videoInfo.title}</h2>

            {/* Type Toggle */}
            <div className="toggle-group">
              {["video", "audio"].map((t) => (
                <button
                  key={t}
                  className={downloadType === t ? "active" : ""}
                  onClick={() => {
                    setDownloadType(t);
                    const first = videoInfo.formats.find((f) => f.type === t);
                    setSelectedFormat(first?.format_id);
                  }}
                >
                  {t === "video" ? "🎬 Video (MP4)" : "🎵 Audio (MP3)"}
                </button>
              ))}
            </div>

            {/* Quality Selector */}
            <select
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value)}
            >
              {filteredFormats.length > 0 ? (
                filteredFormats.map((f) => (
                  <option key={f.format_id} value={f.format_id}>
                    {f.label || f.resolution || f.format_id}
                    {f.filesize ? ` — ${(f.filesize / 1e6).toFixed(1)} MB` : ""}
                  </option>
                ))
              ) : (
                <option disabled>No formats available</option>
              )}
            </select>

            <button
              className="download-btn"
              onClick={handleDownload}
              disabled={downloading || !selectedFormat}
            >
              {downloading
                ? "Downloading..."
                : `⬇ Download ${downloadType === "audio" ? "MP3" : "MP4"}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
