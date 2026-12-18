/**
 * Role-based authorization middleware.
 * Relies exclusively on req.user.role loaded from the database by protect().
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Requires one of the following roles: ${allowedRoles.join(", ")}.`,
      });
    }

    next();
  };
};

module.exports = { authorizeRoles };
