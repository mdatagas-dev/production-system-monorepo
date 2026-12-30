const { canAccessApi } = require("../lib/access");
const redis = require("../src/config/redis");

const SESSION_TTL = Number(process.env.SESSION_TTL) || 8 * 60 * 60;
// Cookies are shared across ports, so separate apps can choose separate names.
const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "session_id";

const parseCookie = (header, name) => {
  if (!header) return null;
  const match = header
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

const auth = async (req, res, next) => {
  try {
    const sessionId = parseCookie(req.headers.cookie || "", SESSION_COOKIE_NAME);

    if (!sessionId) {
      return res.status(401).json({ message: "Unauthorized - No session" });
    }

    const data = await redis.get(`session:${sessionId}`);

    if (!data) {
      return res.status(401).json({ message: "Unauthorized - Session invalid" });
    }

    req.user = JSON.parse(data);
    if (!canAccessApi(req.user, req.baseUrl, req.path, req.method, req.query)) {
      return res.status(403).json({ error: "Akses tidak diizinkan untuk role dan departemen ini" });
    }
    next();
  } catch (error) {
    console.error("Session verification error:", error.message);
    return res.status(401).json({ message: "Unauthorized - Session invalid" });
  }
};

// TV dashboard only needs read-only production data; every other route stays
// behind the normal session check.
const authExceptPublicGet = (path) => (req, res, next) =>
  req.method === "GET" && req.path === path && !parseCookie(req.headers?.cookie || "", SESSION_COOKIE_NAME)
    ? next() : auth(req, res, next);

module.exports = auth;
module.exports.authExceptPublicGet = authExceptPublicGet;
