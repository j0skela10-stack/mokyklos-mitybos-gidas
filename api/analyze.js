const { getProviderStatus, setCors, callGenericAi, readSchemaPrompt } = require('./_ai');

function formatMenuForPrompt(menuData) {
    const days = [
        { id: 'pirmadienis', name: 'Pirmadienis' },
        { id: 'antradienis', name: 'Antradienis' },
        { id: 'treciadienis', name: 'Trečiadienis' },
        { id: 'ketvirtadienis', name: 'Ketvirtadienis' },
        { id: 'penktadienis', name: 'Penktadienis' }
    ];

    const lines = ['VARTOTOJO ĮVESTAS MOKYKLOS VALGYKLOS SAVAITĖS MENIU:'];
    for (const d of days) {
        const dayObj = (menuData && menuData[d.id]) || {};
        lines.push(`\n=== ${d.name.toUpperCase()} ===`);
        const sriuba = (dayObj.sriuba || '').trim();
        const pagrindinis = (dayObj.pagrindinis || '').trim();
        const garnyras = (dayObj.garnyras || '').trim();
        const salotos = (dayObj.salotos || '').trim();
        const gerimas = (dayObj.gerimas || '').trim();
        const desertas = (dayObj.desertas || '').trim();
        const pilnasTekstas = (dayObj.pilnasTekstas || '').trim();

        const hasStructured = sriuba || pagrindinis || garnyras || salotos || gerimas || desertas;
        if (!hasStructured && !pilnasTekstas) {
            lines.push('Šiai dienai patiekalai nebuvo įrašyti (tuščia diena).');
        } else {
            if (hasStructured) {
                lines.push(`- Sriuba / pirmasis patiekalas: ${sriuba || '(neįrašyta)'}`);
                lines.push(`- Pagrindinis patiekalas: ${pagrindinis || '(neįrašyta)'}`);
                lines.push(`- Garnyras: ${garnyras || '(neįrašyta)'}`);
                lines.push(`- Salotos / daržovės / priedai: ${salotos || '(neįrašyta)'}`);
                lines.push(`- Gėrimas: ${gerimas || '(neįrašyta)'}`);
                lines.push(`- Desertas / papildomas maistas: ${desertas || '(neįrašyta)'}`);
            }
            if (pilnasTekstas) {
                lines.push(`- Įklijuotas pilnas dienos meniu tekstas: ${pilnasTekstas}`);
            }
        }
    }
    return lines.join('\n');
}

module.exports = async (req, res) => {
    setCors(res);
    if (req.method === 'OPTIONS') return res.status(204).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });

    const status = getProviderStatus();
    if (!status.configured) {
        return res.status(503).json({
            error: 'AI_API_NOT_CONFIGURED',
            message: 'AI API dar nesukonfigūruota Vercel aplinkoje. Pridėkite GEMINI_API_KEY arba OPENAI_API_KEY per Vercel Settings → Environment Variables.'
        });
    }

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        if (!body.menu) {
            return res.status(400).json({ error: 'EMPTY_MENU', message: 'Nepateiktas savaitės valgiaraštis.' });
        }
        const systemPrompt = readSchemaPrompt();
        const userPrompt = formatMenuForPrompt(body.menu);
        const { data } = await callGenericAi(systemPrompt, [{ text: userPrompt }], userPrompt, 0.35);
        return res.status(200).json({
            ok: true,
            provider: status.provider,
            model: status.model,
            analyzedAt: new Date().toISOString(),
            analysis: data
        });
    } catch (err) {
        return res.status(500).json({ error: err.code || 'SERVER_ERROR', message: err.message });
    }
};
