const mongoose = require("mongoose");

const CERTIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"];

const certificationSchema = new mongoose.Schema(
  {
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Applicant reference is required."],
      index: true,
    },
    certificateName: {
      type: String,
      required: [true, "Certificate name is required."],
      trim: true,
      minlength: [2, "Certificate name must be at least 2 characters."],
      maxlength: [150, "Certificate name cannot exceed 150 characters."],
    },
    issuingOrganization: {
      type: String,
      required: [true, "Issuing organization is required."],
      trim: true,
      minlength: [2, "Issuing organization must be at least 2 characters."],
      maxlength: [150, "Issuing organization cannot exceed 150 characters."],
    },
    certificateNumber: {
      type: String,
      required: [true, "Certificate number is required."],
      trim: true,
      minlength: [2, "Certificate number must be at least 2 characters."],
      maxlength: [100, "Certificate number cannot exceed 100 characters."],
    },
    issueDate: {
      type: Date,
      required: [true, "Issue date is required."],
    },
    expiryDate: {
      type: Date,
      default: null,
      validate: {
        validator: function validateExpiryDate(value) {
          if (!value || !this.issueDate) return true;
          return new Date(value) >= new Date(this.issueDate);
        },
        message: "Expiry date cannot be earlier than the issue date.",
      },
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
      minlength: [5, "Description must be at least 5 characters."],
      maxlength: [1000, "Description cannot exceed 1000 characters."],
    },
    status: {
      type: String,
      enum: {
        values: CERTIFICATION_STATUSES,
        message: "Status must be PENDING, VERIFIED, or REJECTED.",
      },
      default: "PENDING",
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    verificationRemarks: {
      type: String,
      trim: true,
      maxlength: [500, "Verification remarks cannot exceed 500 characters."],
      default: "",
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

certificationSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Certification = mongoose.model("Certification", certificationSchema);

module.exports = { Certification, CERTIFICATION_STATUSES };
