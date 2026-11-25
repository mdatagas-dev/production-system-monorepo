const apiBaseUrl = require("./urlEndPoint");

// Path relatif backend (mis. /uploads/models/x.jpg) dibuka lewat origin API:
// /studio/api di produksi (lewat rewrite Next), URL dev di development.
// URL eksternal dari data lama dan protocol-relative (//host) dibiarkan.
const resolveImageUrl = (src) =>
  typeof src === "string" && src.startsWith("/") && !src.startsWith("//")
    ? `${apiBaseUrl}${src}`
    : src;

module.exports = resolveImageUrl;
