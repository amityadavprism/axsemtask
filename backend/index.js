const path = require('node:path')
require('dotenv').config({ path: path.join(__dirname, '.env') })

const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')
const User = require('./model/UserModel')
const userRoutes = require('./route/UserRoute')

const app = express()
const port = Number(process.env.PORT) || 5000

if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Add it to backend/.env.')
}

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }))
app.use(express.json({ limit: '10kb' }))

app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'orbit-auth' })
})

app.use('/api/auth', userRoutes)

app.use((err, _req, res, _next) => {
    console.error(err)
    res.status(500).json({ message: 'Something went wrong. Please try again.' })
})

mongoose.connect(process.env.MONGO_URI)
    .then(async() => {
        await User.updateMany(
            { $or: [{ role: { $exists: false } }, { role: null }, { role: '' }] },
            { $set: { role: 'user' } },
        )

        const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)
        if (adminEmails.length) {
            await User.updateMany({ email: { $in: adminEmails } }, { $set: { role: 'admin' } })
        }

        app.listen(port, () => console.log(`Orbit auth API listening on http://localhost:${port}`))
    })
    .catch((error) => {
        console.error('MongoDB connection failed:', error.message)
        process.exitCode = 1
    })
