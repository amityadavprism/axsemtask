const mongoose = require('mongoose')

const otpChallengeSchema = new mongoose.Schema({
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, required: true, enum: ['verify', 'reset'] },
    hash: { type: Buffer, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true })

otpChallengeSchema.index({ email: 1, purpose: 1 }, { unique: true })

module.exports = mongoose.models.OtpChallenge || mongoose.model('OtpChallenge', otpChallengeSchema)
