const { getProviderStatus, setCors, callGenericAi } = require('./_ai');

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
        if (!body.summary) {
            return res.status(400).json({ error: 'EMPTY_SUMMARY', message: 'Nepateikti mitybos dienoraščio duomenys.' });
        }

        const systemPrompt = `Tu esi atsakingas visuomenės sveikatos ir mitybos patarėjas lietuvių kalba.
Analizuok TIK pateiktus anonimizuotus mitybos dienoraščio duomenis (įskaitant valgymo laikus "eatenAt", garnyrus ir greito/saldaus maisto įrašus).
GRIEŽTOS TAISYKLĖS:
1. Remkis TIK užfiksuotais duomenimis. Niekada neišgalvok produktų, laikų ar išvadų.
2. Niekada nediagnozuok ligų ir neteik medicininių diagnozių.
3. Jei amžius < 18 m. (vaikas/paauglys), NIEKADA neteik svorio metimo ar kalorijų deficito rekomendacijų – tik subalansuotos mitybos informacija ir nurodyk, kad individualius poreikius įvertina kvalifikuotas specialistas.
4. BŪTINAI įvertink valgymo laiką ir režimą ("valgymoLaikasIrRezimas"): ar buvo pusryčiai, ar nevalgoma per vėlai vakare (po 21:00), ar tolygūs tarpai, bei draugiškai patark dėl greito/saldaus maisto ir garnyrų balanso.
5. Grąžink TIK gryną JSON objektą:
{"apzvalga":"...","balansas":"...","valgymoLaikasIrRezimas":"...","trukumai":["..."],"baltymaiSkaidulosDarzoves":"...","kituValgiuIdejos":["..."],"praktiniaiPasiulymai":["..."],"duomenuPastaba":"..."}`;

        const userPrompt = `ANONIMIZUOTA MITYBOS SUVESTINĖ:\n${JSON.stringify(body.summary, null, 2)}`;
        const { data } = await callGenericAi(systemPrompt, [{ text: userPrompt }], userPrompt, 0.25);

        return res.status(200).json({
            ok: true,
            provider: status.provider,
            model: status.model,
            analyzedAt: new Date().toISOString(),
            advice: data
        });
    } catch (err) {
        return res.status(500).json({ error: err.code || 'SERVER_ERROR', message: err.message });
    }
};
