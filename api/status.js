const { getProviderStatus, setCors } = require('./_ai');

module.exports = (req, res) => {
    setCors(res);
    if (req.method === 'OPTIONS') return res.status(204).end();
    return res.status(200).json(getProviderStatus());
};
