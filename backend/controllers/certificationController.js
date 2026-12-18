const mongoose = require("mongoose");
const { Certification, CERTIFICATION_STATUSES } = require("../models/Certification");
const { User } = require("../models/User");

const VALID_DECISIONS = ["VERIFIED", "REJECTED"];

/**
 * POST /api/certifications
 * APPLICANT only: Submit a new certification request (always initialized to PENDING).
 */
const createCertification = async (req, res, next) => {
  try {
    const {
      certificateName,
      issuingOrganization,
      certificateNumber,
      issueDate,
      expiryDate,
      description,
    } = req.body;

    if (
      !certificateName ||
      !issuingOrganization ||
      !certificateNumber ||
      !issueDate ||
      !description
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Certificate name, issuing organization, certificate number, issue date, and description are required.",
      });
    }

    const parsedIssueDate = new Date(issueDate);
    if (Number.isNaN(parsedIssueDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue date provided.",
      });
    }

    let parsedExpiryDate = null;
    if (expiryDate) {
      parsedExpiryDate = new Date(expiryDate);
      if (Number.isNaN(parsedExpiryDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid expiry date provided.",
        });
      }
      if (parsedExpiryDate < parsedIssueDate) {
        return res.status(400).json({
          success: false,
          message: "Expiry date cannot be earlier than the issue date.",
        });
      }
    }

    const certification = await Certification.create({
      applicant: req.user._id,
      certificateName: String(certificateName).trim(),
      issuingOrganization: String(issuingOrganization).trim(),
      certificateNumber: String(certificateNumber).trim(),
      issueDate: parsedIssueDate,
      expiryDate: parsedExpiryDate,
      description: String(description).trim(),
      status: "PENDING",
    });

    return res.status(201).json({
      success: true,
      message: "Certification request submitted successfully.",
      certification,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/certifications/my
 * APPLICANT only: Retrieve all certifications submitted by the logged-in applicant.
 */
const getMyCertifications = async (req, res, next) => {
  try {
    const certifications = await Certification.find({ applicant: req.user._id })
      .populate("verifiedBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: certifications.length,
      certifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/certifications
 * VERIFIER only: Retrieve all applicants' certification requests with optional status/search filter.
 */
const getAllCertifications = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== "ALL") {
      if (!CERTIFICATION_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status filter. Allowed values: PENDING, VERIFIED, REJECTED.",
        });
      }
      filter.status = status;
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingApplicants = await User.find({
        $or: [{ name: regex }, { email: regex }],
      }).select("_id");

      const applicantIds = matchingApplicants.map((u) => u._id);

      filter.$or = [
        { certificateName: regex },
        { issuingOrganization: regex },
        { certificateNumber: regex },
        ...(applicantIds.length > 0 ? [{ applicant: { $in: applicantIds } }] : []),
      ];
    }

    const certifications = await Certification.find(filter)
      .populate("applicant", "name email")
      .populate("verifiedBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: certifications.length,
      certifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/certifications/:id
 * VERIFIER can view any certification; APPLICANT can only view their own.
 */
const getCertificationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid certification ID.",
      });
    }

    const certification = await Certification.findById(id)
      .populate("applicant", "name email role")
      .populate("verifiedBy", "name email role");

    if (!certification) {
      return res.status(404).json({
        success: false,
        message: "Certification request not found.",
      });
    }

    if (
      req.user.role === "APPLICANT" &&
      !certification.applicant._id.equals(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden. You can only view your own certification requests.",
      });
    }

    return res.status(200).json({
      success: true,
      certification,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/certifications/:id/decision
 * VERIFIER only: Atomically verify or reject a PENDING certification exactly once.
 * Returns HTTP 409 Conflict if the certification has already been processed.
 */
const decideCertification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision, remarks } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid certification ID.",
      });
    }

    if (!decision || !VALID_DECISIONS.includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be either VERIFIED or REJECTED.",
      });
    }

    if (remarks !== undefined && typeof remarks !== "string") {
      return res.status(400).json({
        success: false,
        message: "Verification remarks must be a text string.",
      });
    }

    const cleanRemarks = typeof remarks === "string" ? remarks.trim() : "";

    // Atomic conditional update: succeeds ONLY if status is still PENDING.
    const updatedCertification = await Certification.findOneAndUpdate(
      { _id: id, status: "PENDING" },
      {
        $set: {
          status: decision,
          verifiedBy: req.user._id,
          verificationRemarks: cleanRemarks,
          verifiedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    )
      .populate("applicant", "name email")
      .populate("verifiedBy", "name email");

    if (!updatedCertification) {
      const existing = await Certification.findById(id).select("status");
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Certification request not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "This certification has already been processed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Certification has been ${decision.toLowerCase()}.`,
      certification: updatedCertification,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCertification,
  getMyCertifications,
  getAllCertifications,
  getCertificationById,
  decideCertification,
};
