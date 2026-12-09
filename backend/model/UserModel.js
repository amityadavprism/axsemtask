const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 80,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 254,
    },
    emailVerified: {
        type: Boolean,
        default: false,
    },
    role: {
        type: String,
        enum: ['admin', 'user'],
        default: 'user',
    },
    avatarUrl: {
        type: String,
        trim: true,
        maxlength: 2048,
        default: '',
    },
    avatarPublicId: {
        type: String,
        trim: true,
        maxlength: 512,
        default: '',
    },
    mobile: {
        type: String,
        trim: true,
        maxlength: 20,
        default: '',
    },
    bio: {
        type: String,
        trim: true,
        maxlength: 250,
        default: '',
    },
    passwordHash: {
        type: String,
        required: true,
        select: false,
    },
}, { timestamps: true })

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
