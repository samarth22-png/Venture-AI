/**
 * Recursively strips keys starting with '$' from objects to prevent NoSQL injection.
 * MongoDB operators like $gt, $ne, $regex can be injected via JSON body payloads.
 *
 * @param {*} data - The input data to sanitize
 * @returns {*} Sanitized data with dangerous keys removed
 */
const sanitizeObject = (data) => {
  if (data === null || data === undefined) return data;
  if (typeof data !== "object") return data;

  if (Array.isArray(data)) {
    return data.map(sanitizeObject);
  }

  const sanitized = {};
  for (const key of Object.keys(data)) {
    // Strip any key that starts with '$' (MongoDB operator injection)
    if (key.startsWith("$")) continue;
    sanitized[key] = sanitizeObject(data[key]);
  }
  return sanitized;
};

/**
 * Express middleware to sanitize req.body, req.query, and req.params
 * against NoSQL injection attacks.
 */
const sanitizeInput = (req, res, next) => {
  if (req.body) req.body = sanitizeObject(req.body);
  if (req.query) req.query = sanitizeObject(req.query);
  if (req.params) req.params = sanitizeObject(req.params);
  next();
};

module.exports = { sanitizeInput };
