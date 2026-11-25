const { toJakartaTimestamp } = require("../lib/datetime");

const logger = (req, res, next) => {
  const time = toJakartaTimestamp(new Date());
  const method = req.method;
  const url = req.originalUrl;
  const ip = req.ip;

  console.log(`[${time}] ${method} ${url} - ${ip}`);
  next();
};

module.exports = logger;
