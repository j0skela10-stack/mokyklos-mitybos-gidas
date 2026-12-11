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
        if (!body.text && !body.imageBase64) {
            return res.status(400).json({ error: 'EMPTY_FOOD_INPUT', message: 'Įveskite maisto aprašymą arba įkelkite nuotrauką.' });
        }

        const systemPrompt = `Tu esi patikimas mitybos duomenų analizatorius lietuvių kalba.
Tavo užduotis – atpažinti KIEKVIENĄ maisto produktą, patiekalą, kepinį, užkandį, padažą ar gėrimą iš vartotojo teksto ir/arba nuotraukos, nustatyti kiekį gramais (g) arba ml ir apskaičiuoti maistinę vertę (kalorijos kcal, baltymai g, angliavandeniai g, riebalai g, skaidulos g, cukrus g) remiantis standartinėmis USDA/SAM bei populiarių patiekalų sudėties vertėmis.
Puikiai atpažink ir greitą / saldų / nesveiką maistą: cinamoninės bandelės, submarinas (ilgas sumuštinis / Subway), cheeseburger / čizburgeris, Big Mac, nagetsai, gruzdintos bulvytės (fri), hotdogas, kebabas, pica, kibinas, čeburekas, spurgos, kruasanas, Snickers / Twix / Mars / Kinder, traškučiai, guminukai, Rollton, energetinis gėrimas, kola, milkshake, padažai bei garnyrai (grikiai, ryžiai, bulvės, makaronai, salotos).
Jei kiekis nenurodytas arba matomas tik nuotraukoje, nustatyk "quantityEstimated": true ir įrašyk trumpą lietuvišką paaiškinimą į "estimationNote".
Grąžink TIK gryną JSON objektą:
{"items":[{"name":"Produkto pavadinimas lietuvių kalba","grams":150,"quantityEstimated":false,"estimationNote":"","kcal":248,"protein":46.5,"carbs":0.0,"fat":5.4,"fiber":0.0,"sugar":0.0}],"note":""}`;

        const userText = body.text && body.text.trim()
            ? `Atpažink produktus, jų kiekius ir maistinę vertę iš šio aprašymo: ${body.text.trim()}`
            : 'Atpažink maisto produktus šioje nuotraukoje, apytiksliai įvertink jų porcijų svorį gramais ir apskaičiuok maistinę vertę.';

        const geminiParts = [{ text: userText }];
        let openaiContent = userText;

        if (body.imageBase64 && body.imageMimeType) {
            geminiParts.push({ inlineData: { mimeType: body.imageMimeType, data: body.imageBase64 } });
            openaiContent = [
                { type: 'text', text: userText },
                { type: 'image_url', image_url: { url: `data:${body.imageMimeType};base64,${body.imageBase64}` } }
            ];
        }

        const { data } = await callGenericAi(systemPrompt, geminiParts, openaiContent, 0.25);
        return res.status(200).json({
            ok: true,
            provider: status.provider,
            model: status.model,
            result: data
        });
    } catch (err) {
        return res.status(500).json({ error: err.code || 'SERVER_ERROR', message: err.message });
    }
};
