const express = require("express");
const {
  createCertification,
  getMyCertifications,
  getAllCertifications,
  getCertificationById,
  decideCertification,
} = require("../controllers/certificationController");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const router = express.Router();

// All certification routes require authentication
router.use(protect);

// Applicant-only endpoints
router.post("/", authorizeRoles("APPLICANT"), createCertification);
router.get("/my", authorizeRoles("APPLICANT"), getMyCertifications);

// Verifier-only endpoints
router.get("/", authorizeRoles("VERIFIER"), getAllCertifications);
router.patch("/:id/decision", authorizeRoles("VERIFIER"), decideCertification);

// Shared detail view (enforces ownership for APPLICANT in controller)
router.get("/:id", authorizeRoles("APPLICANT", "VERIFIER"), getCertificationById);

module.exports = router;
