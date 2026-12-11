const { setCors } = require('./_ai');

module.exports = (req, res) => {
    setCors(res);
    if (req.method === 'OPTIONS') return res.status(204).end();
    return res.status(400).json({
        ok: false,
        error: 'VERCEL_ENV_REQUIRED',
        message: 'Vercel serveryje API raktas pridedamas per Vercel Dashboard → Settings → Environment Variables (GEMINI_API_KEY arba OPENAI_API_KEY), o tada paspaudus Redeploy.'
    });
};
