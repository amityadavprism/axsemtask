const crypto = require('node:crypto')
const { promisify } = require('node:util')
const express = require('express')
const nodemailer = require('nodemailer')
const { createHash } = require('node:crypto')
const User = require('../model/UserModel')
const Session = require('../model/SessionModel')
const OtpChallenge = require('../model/OtpChallengeModel')
const OtpRequest = require('../model/OtpRequestModel')

const router = express.Router()
const scrypt = promisify(crypto.scrypt)
const sessionLifetime = 7 * 24 * 60 * 60 * 1000
const otpLifetime = 10 * 60 * 1000
const otpSecret = process.env.OTP_SECRET || process.env.MONGO_URI || crypto.randomBytes(32).toString('hex')
const gmailOAuthReady = Boolean(process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET && process.env.GMAIL_REFRESH_TOKEN && process.env.GMAIL_USER)
const smtpReady = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_FROM)
const smtpMailer = smtpReady ? nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
}) : null
const mailerReady = Boolean(gmailOAuthReady || smtpMailer)
let gmailSenderVerified = false

async function sendWithGmailApi(message) {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            client_id: process.env.GMAIL_CLIENT_ID,
            client_secret: process.env.GMAIL_CLIENT_SECRET,
            refresh_token: process.env.GMAIL_REFRESH_TOKEN,
            grant_type: 'refresh_token',
        }),
    })
    const tokenData = await tokenResponse.json()
    if (!tokenResponse.ok || !tokenData.access_token) {
        throw new Error(`Google OAuth token request failed (${tokenResponse.status}): ${tokenData.error || 'No access token returned.'}`)
    }

    if (!gmailSenderVerified) {
        const profileResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        })
        const profile = await profileResponse.json()
        if (!profileResponse.ok) {
            throw new Error(`Could not verify the Gmail OAuth account (${profileResponse.status}): ${profile.error?.message || 'Gmail API profile request failed.'}`)
        }
        if (String(profile.emailAddress || '').toLowerCase() !== String(process.env.GMAIL_USER || '').toLowerCase()) {
            throw new Error('GMAIL_USER does not match the Gmail account linked to GMAIL_REFRESH_TOKEN.')
        }
        gmailSenderVerified = true
    }

    const mimeMessage = [
        `From: Axsem Task <${process.env.GMAIL_USER}>`,
        `To: ${message.to}`,
        `Subject: ${message.subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: 7bit',
        '',
        message.html,
    ].join('\r\n')
    const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: Buffer.from(mimeMessage).toString('base64url') }),
    })
    if (!sendResponse.ok) {
        const details = await sendResponse.json().catch(() => ({}))
        throw new Error(`Gmail API rejected the message (${sendResponse.status}): ${details.error?.message || 'Unknown Gmail API error.'}`)
    }
}

function normalizeEmail(value) {
    return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function emailIsValid(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
}

function validPassword(password) {
    return typeof password === 'string' && password.length >= 8 && password.length <= 128
}

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex')
    const hash = await scrypt(password, salt, 64)
    return `${salt}:${hash.toString('hex')}`
}

async function passwordMatches(password, storedHash) {
    if (typeof storedHash !== 'string') return false
    const [salt, hash] = storedHash.split(':')
    if (!salt || !hash) return false
    const expected = Buffer.from(hash, 'hex')
    const actual = await scrypt(password, salt, expected.length)
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role || 'user',
        avatarUrl: user.avatarUrl || '',
        avatarPublicId: user.avatarPublicId || '',
        mobile: user.mobile || '',
        bio: user.bio || '',
        createdAt: user.createdAt,
    }
}

async function createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex')
    await Session.create({
        userId,
        tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + sessionLifetime),
    })
    return token
}

function otpKey(email, purpose) {
    return `${purpose}:${email}`
}

function hashOtp(key, code) {
    return crypto.createHmac('sha256', otpSecret).update(`${key}:${code}`).digest()
}

async function sendOtp(email, purpose) {
    const now = Date.now()
    const requestWindowStart = new Date(now - 15 * 60 * 1000)
    const requestCount = await OtpRequest.countDocuments({ email, createdAt: { $gt: requestWindowStart } })
    if (requestCount >= 5) {
        const error = new Error('Too many codes requested. Please try again in 15 minutes.')
        error.status = 429
        throw error
    }

    const key = otpKey(email, purpose)
    const code = String(crypto.randomInt(0, 10000)).padStart(4, '0')
    await OtpRequest.create({ email, expiresAt: new Date(now + 15 * 60 * 1000) })
    await OtpChallenge.findOneAndUpdate({ email, purpose }, { hash: hashOtp(key, code), expiresAt: new Date(now + otpLifetime), attempts: 0 }, { upsert: true, new: true, setDefaultsOnInsert: true }, )

    const message = {
        from: process.env.MAIL_FROM || `Axsem Task <${process.env.GMAIL_USER}>`,
        to: email,
        subject: purpose === 'verify' ? 'Verify your Axsem Task email' : 'Reset your Axsem Task password',
        text: `Your ${purpose === 'verify' ? 'email verification' : 'password reset'} code is ${code}. It expires in 10 minutes.`,
        html: `<p>Your ${purpose === 'verify' ? 'email verification' : 'password reset'} code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes.</p>`,
    }

    try {
        if (gmailOAuthReady) {
            try {
                await sendWithGmailApi(message)
                return
            } catch (oauthError) {
                if (!smtpMailer) throw oauthError
                console.error('Gmail API delivery failed; trying SMTP fallback:', oauthError.message)
            }
        }
        if (smtpMailer) {
            await smtpMailer.sendMail(message)
            return
        }
        throw new Error('Email delivery is not configured.')
    } catch (error) {
        await OtpChallenge.deleteOne({ email, purpose })
        throw error
    }
}

async function verifyOtp(email, purpose, code) {
    const key = otpKey(email, purpose)
    const challenge = await OtpChallenge.findOne({ email, purpose })
    if (!challenge) return { error: 'Request a new 4-digit code first.' }
    if (Date.now() > challenge.expiresAt.getTime()) {
        await OtpChallenge.deleteOne({ _id: challenge._id })
        return { error: 'That code has expired. Request a new one.' }
    }
    if (challenge.attempts >= 5) {
        await OtpChallenge.deleteOne({ _id: challenge._id })
        return { error: 'Too many incorrect attempts. Request a new code.' }
    }

    challenge.attempts += 1
    const providedHash = hashOtp(key, code)
    if (!crypto.timingSafeEqual(providedHash, challenge.hash)) {
        if (challenge.attempts >= 5) {
            await OtpChallenge.deleteOne({ _id: challenge._id })
            return { error: 'Too many incorrect attempts. Request a new code.' }
        }
        await challenge.save()
        return { error: 'That code is incorrect. Check it and try again.' }
    }
    await OtpChallenge.deleteOne({ _id: challenge._id })
    return { verified: true }
}

async function requireSession(req, res, next) {
    const authorization = req.get('authorization') || ''
    const token = authorization.replace(/^Bearer\s+/i, '')
    const tokenHash = token ? crypto.createHash('sha256').update(token).digest('hex') : ''
    const session = tokenHash ? await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } }) : null
    if (!session) {
        if (tokenHash) await Session.deleteOne({ tokenHash })
        return res.status(401).json({ message: 'Please sign in again to continue.' })
    }

    const user = await User.findById(session.userId)
    if (!user) {
        await Session.deleteOne({ _id: session._id })
        return res.status(401).json({ message: 'Please sign in again to continue.' })
    }
    req.authUser = user
    req.sessionId = session._id
    return next()
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.authUser || req.authUser.role !== role) {
            return res.status(403).json({ message: 'You do not have access to this page.' })
        }
        return next()
    }
}

router.post('/signup', async(req, res) => {
    const body = req.body || {}
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = normalizeEmail(body.email)
    const password = body.password

    if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ message: 'Name must be between 2 and 80 characters.' })
    }
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (!validPassword(password)) {
        return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' })
    }
    if (!mailerReady) return res.status(503).json({ message: 'Email delivery is not configured on the backend host.' })

    const existingUser = await User.findOne({ email })
    if (existingUser) {
        return res.status(409).json({
            message: existingUser.emailVerified ?
                'An account with this email already exists. Sign in instead.' : 'This account is waiting for email verification. Sign in to resend the code.'
        })
    }

    const passwordHash = await hashPassword(password)
    try {
        const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map(normalizeEmail).filter(Boolean)
        const role = adminEmails.includes(email) ? 'admin' : 'user'
        const user = await User.create({ name, email, passwordHash, role, emailVerified: false })
        try {
            await sendOtp(email, 'verify')
        } catch (error) {
            await User.deleteOne({ _id: user.id })
            console.error('Verification email could not be sent:', error.message)
            return res.status(error.status || 502).json({ message: error.status ? error.message : 'Email delivery failed. Check Gmail OAuth2 or SMTP settings in the backend host logs.' })
        }
        return res.status(201).json({ message: 'A 4-digit verification code was sent to your email.' })
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'An account with this email already exists. Sign in instead.' })
        }
        throw error
    }
})

router.post('/login', async(req, res) => {
    const body = req.body || {}
    const email = normalizeEmail(body.email)
    const password = body.password

    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
        return res.status(400).json({ message: 'Enter a password with no more than 128 characters.' })
    }

    const user = await User.findOne({ email }).select('+passwordHash')
    if (!user || !(await passwordMatches(password, user.passwordHash))) {
        return res.status(401).json({ message: 'Email or password is incorrect.' })
    }
    if (!user.emailVerified) {
        return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email before signing in.' })
    }

    const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map(normalizeEmail).filter(Boolean)
    if (adminEmails.includes(email) && user.role !== 'admin') {
        user.role = 'admin'
        await user.save()
    }

    const token = await createSession(user.id)
    return res.json({ message: 'Signed in successfully.', user: publicUser(user), token })
})

router.get('/me', requireSession, (_req, res) => {
    return res.json({ user: publicUser(_req.authUser) })
})

router.get('/search', requireSession, (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''
    const user = req.authUser
    const matches = query && `${user.name} ${user.email}`.toLowerCase().includes(query) ? [publicUser(user)] : []
    return res.json({ users: matches })
})

router.get('/admin', requireSession, requireRole('admin'), (_req, res) => {
    return res.json({ message: 'Administrator access is active.' })
})

router.post('/cloudinary-signature', requireSession, (req, res) => {
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env
    if (!cloudName || !apiKey || !apiSecret) {
        return res.status(503).json({ message: 'Cloudinary is not configured on the server.' })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const folder = `profile-photos/${req.authUser.id}`
    const params = `folder=${folder}&timestamp=${timestamp}`
    const signature = createHash('sha1').update(`${params}${apiSecret}`).digest('hex')
    return res.json({ cloudName, apiKey, timestamp, folder, signature })
})

router.delete('/avatar', requireSession, async(req, res) => {
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env
    const publicId = req.authUser.avatarPublicId || ''

    if (publicId && publicId.startsWith(`profile-photos/${req.authUser.id}/`)) {
        if (!cloudName || !apiKey || !apiSecret) {
            return res.status(503).json({ message: 'Cloudinary is not configured on the backend.' })
        }

        const timestamp = Math.floor(Date.now() / 1000)
        const signature = crypto.createHash('sha1')
            .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
            .digest('hex')
        const body = new URLSearchParams({ api_key: apiKey, public_id: publicId, timestamp: String(timestamp), signature })
        const cloudResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        })
        const cloudResult = await cloudResponse.json()
        if (!cloudResponse.ok || !['ok', 'not found'].includes(cloudResult.result)) {
            return res.status(502).json({ message: 'Could not remove the Cloudinary photo. Please try again.' })
        }
    }

    req.authUser.avatarUrl = ''
    req.authUser.avatarPublicId = ''
    await req.authUser.save()
    return res.json({ message: 'Profile photo removed.', user: publicUser(req.authUser) })
})

router.post('/verify-email', async(req, res) => {
    const body = req.body || {}
    const email = normalizeEmail(body.email)
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (!/^\d{4}$/.test(code)) return res.status(400).json({ message: 'Enter the 4-digit verification code.' })

    const result = await verifyOtp(email, 'verify', code)
    if (!result.verified) return res.status(400).json({ message: result.error })
    const user = await User.findOneAndUpdate({ email }, { emailVerified: true }, { new: true })
    if (!user) return res.status(400).json({ message: 'No account found for this email. Create an account first.' })
    const token = await createSession(user.id)
    return res.json({ message: 'Email verified successfully.', user: publicUser(user), token })
})

router.post('/resend-verification', async(req, res) => {
    const body = req.body || {}
    const email = normalizeEmail(body.email)
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (!mailerReady) return res.status(503).json({ message: 'Email delivery is not configured on the backend host.' })

    const user = await User.findOne({ email })
    if (user && !user.emailVerified) {
        try {
            await sendOtp(email, 'verify')
        } catch (error) {
            console.error('Verification email could not be sent:', error.message)
            return res.status(error.status || 502).json({ message: error.status ? error.message : 'Could not send the verification email. Try again later.' })
        }
    }
    return res.json({ message: 'If this address has an unverified account, a new code has been sent.' })
})

router.post('/forgot-password', async(req, res) => {
    const body = req.body || {}
    const email = normalizeEmail(body.email)
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (!mailerReady) return res.status(503).json({ message: 'Email delivery is not configured on the backend host.' })

    const user = await User.findOne({ email, emailVerified: true })
    if (user) {
        try {
            await sendOtp(email, 'reset')
        } catch (error) {
            console.error('Password reset email could not be sent:', error.message)
            return res.status(error.status || 502).json({ message: error.status ? error.message : 'Could not send the reset email. Try again later.' })
        }
    }
    return res.json({ message: 'If a verified account exists for this address, a reset code has been sent.' })
})

router.post('/reset-password', async(req, res) => {
    const body = req.body || {}
    const email = normalizeEmail(body.email)
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    const password = body.password
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (!/^\d{4}$/.test(code)) return res.status(400).json({ message: 'Enter the 4-digit reset code.' })
    if (!validPassword(password)) {
        return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' })
    }

    const result = await verifyOtp(email, 'reset', code)
    if (!result.verified) return res.status(400).json({ message: result.error })
    const user = await User.findOne({ email, emailVerified: true })
    if (!user) return res.status(400).json({ message: 'Could not reset password for this account.' })
    user.passwordHash = await hashPassword(password)
    await user.save()
    await Session.deleteMany({ userId: user._id })
    return res.json({ message: 'Password reset successfully. Sign in with your new password.' })
})

router.patch('/me', requireSession, async(req, res) => {
    const body = req.body || {}
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = normalizeEmail(body.email)
    const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : ''
    const bio = typeof body.bio === 'string' ? body.bio.trim() : ''
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : ''
    const avatarPublicId = typeof body.avatarPublicId === 'string' ? body.avatarPublicId.trim() : ''

    if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ message: 'Name must be between 2 and 80 characters.' })
    }
    if (!emailIsValid(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
    if (mobile && (!/^\+?[0-9\s().-]+$/.test(mobile) || mobile.replace(/\D/g, '').length < 7 || mobile.replace(/\D/g, '').length > 15)) {
        return res.status(400).json({ message: 'Enter a valid mobile number with 7 to 15 digits.' })
    }
    if (bio.length > 250) return res.status(400).json({ message: 'Bio must be 250 characters or fewer.' })
    if (avatarUrl && (!avatarUrl.startsWith('https://res.cloudinary.com/') || avatarUrl.length > 2048)) {
        return res.status(400).json({ message: 'Choose a valid Cloudinary profile photo.' })
    }
    if (avatarPublicId && (!avatarPublicId.startsWith(`profile-photos/${req.authUser.id}/`) || avatarPublicId.length > 512)) {
        return res.status(400).json({ message: 'Choose a valid Cloudinary profile photo.' })
    }

    try {
        const user = await User.findByIdAndUpdate(
            req.authUser.id, { name, email, mobile, bio, avatarUrl, avatarPublicId }, { new: true, runValidators: true },
        )
        return res.json({ message: 'Profile updated successfully.', user: publicUser(user) })
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'That email address is already in use.' })
        }
        throw error
    }
})

router.patch('/password', requireSession, async(req, res) => {
    const body = req.body || {}
    const currentPassword = body.currentPassword
    const newPassword = body.newPassword
    const user = await User.findById(req.authUser.id).select('+passwordHash')

    if (typeof currentPassword !== 'string' || !(await passwordMatches(currentPassword, user.passwordHash))) {
        return res.status(400).json({ message: 'Current password is incorrect.' })
    }
    if (!validPassword(newPassword)) {
        return res.status(400).json({ message: 'New password must be between 8 and 128 characters.' })
    }
    if (currentPassword === newPassword) {
        return res.status(400).json({ message: 'Choose a new password different from your current one.' })
    }

    user.passwordHash = await hashPassword(newPassword)
    await user.save()
    await Session.deleteMany({ userId: user._id, _id: { $ne: req.sessionId } })
    return res.json({ message: 'Password updated successfully.' })
})

router.post('/logout', requireSession, (req, res) => {
    return Session.deleteOne({ _id: req.sessionId })
        .then(() => res.json({ message: 'Signed out successfully.' }))
})

module.exports = router
