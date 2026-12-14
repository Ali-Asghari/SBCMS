import jwt from "jsonwebtoken";

export function createAuthMiddleware(jwtSecret) {
  return function requireAuth(req, res, next) {
    const authorization = req.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication is required." });
    }
    try {
      const payload = jwt.verify(authorization.slice(7), jwtSecret);
      req.admin = { id: payload.sub, username: payload.username, role: payload.role };
      return next();
    } catch {
      return res.status(401).json({ error: "The authentication token is invalid or expired." });
    }
  };
}
