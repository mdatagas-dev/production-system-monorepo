const { userRole } = require("../lib/user-role");
const redis = require("../src/config/redis");

const SESSION_TTL = Number(process.env.SESSION_TTL) || 8 * 60 * 60;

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
    const sessionId = parseCookie(req.headers.cookie || "", "session_id");

    if (!sessionId) {
      return res.status(401).json({ message: "Unauthorized - No session" });
    }

    const data = await redis.get(`session:${sessionId}`);

    if (!data) {
      return res.status(401).json({ message: "Unauthorized - Session invalid" });
    }

    req.user = JSON.parse(data);
    if (userRole(req.user) === "qc") {
      const canReadRework = ["GET", "HEAD"].includes(req.method) && (
        (req.baseUrl === "/registscan" && req.path === "/") ||
        (req.baseUrl === "/rdps" && /^\/history\/?$/.test(req.path))
      );
      if (!canReadRework) {
        return res.status(403).json({ error: "QC hanya dapat mengakses data rework" });
      }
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
  req.method === "GET" && req.path === path && !parseCookie(req.headers?.cookie || "", "session_id")
    ? next() : auth(req, res, next);

module.exports = auth;
module.exports.authExceptPublicGet = authExceptPublicGet;
