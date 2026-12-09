const { app, connectDatabase } = require('../backend')

module.exports = async function apiHandler(req, res) {
    try {
        const requestUrl = new URL(req.url, 'http://vercel.local')
        const route = requestUrl.searchParams.get('route')
        if (route !== null) {
            requestUrl.searchParams.delete('route')
            const suffix = requestUrl.searchParams.toString()
            req.url = `/api/${route}${suffix ? `?${suffix}` : ''}`
        }

        await connectDatabase()
        return app(req, res)
    } catch (error) {
        console.error('API request failed:', error.message)
        return res.status(503).json({ message: 'The API is temporarily unavailable. Check the database configuration.' })
    }
}
