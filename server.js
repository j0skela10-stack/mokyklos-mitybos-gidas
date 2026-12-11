/**
 * „Mokyklos mitybos gidas“ – Serverio pusės backend ir AI API integracija
 * STEAM projektas: Pijus, Ignas ir Dominykas
 *
 * Šis serveris:
 * 1. Aptarnauja statinius svetainės failus (index.html, css/, js/).
 * 2. Saugiai laiko AI API raktus (GEMINI_API_KEY arba OPENAI_API_KEY) serverio pusėje (.env faile).
 * 3. Niekada neatskleidžia API raktų naršyklės kodui.
 * 4. Pateikia /api/status, /api/config ir /api/analyze maršrutus.
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const ENV_PATH = path.join(ROOT_DIR, '.env');
const SCHEMA_PATH = path.join(ROOT_DIR, 'ai-schema.json');

function loadEnv() {
    const config = {
        PORT: process.env.PORT || 8080,
        GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
        GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
        OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o-mini'
    };

    if (fs.existsSync(ENV_PATH)) {
        const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || line.startsWith('#')) continue;
            const eqIdx = line.indexOf('=');
            if (eqIdx > 0) {
                const key = line.slice(0, eqIdx).trim();
                let val = line.slice(eqIdx + 1).trim();
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.slice(1, -1);
                }
                if (val !== '') {
                    config[key] = val;
                }
            }
        }
    }
    return config;
}

function getProviderStatus(config) {
    const hasGemini = Boolean(config.GEMINI_API_KEY && config.GEMINI_API_KEY.trim().length > 10);
    const hasOpenAI = Boolean(config.OPENAI_API_KEY && config.OPENAI_API_KEY.trim().length > 10);
    let activeProvider = null;
    let activeModel = null;

    if (hasGemini) {
        activeProvider = 'gemini';
        activeModel = config.GEMINI_MODEL || 'gemini-2.5-flash';
    } else if (hasOpenAI) {
        activeProvider = 'openai';
        activeModel = config.OPENAI_MODEL || 'gpt-4o-mini';
    }

    return {
        serverRunning: true,
        configured: hasGemini || hasOpenAI,
        provider: activeProvider,
        model: activeModel
    };
}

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

function httpsPostJson(hostname, pathUrl, headers, bodyObj) {
    return new Promise((resolve, reject) => {
        const payload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
        const req = https.request(
            {
                hostname,
                port: 443,
                path: pathUrl,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Content-Length': payload.length,
                    ...headers
                }
            },
            (res) => {
                const chunks = [];
                res.on('data', (c) => chunks.push(c));
                res.on('end', () => {
                    const text = Buffer.concat(chunks).toString('utf8');
                    resolve({ statusCode: res.statusCode, text });
                });
            }
        );
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

function extractCleanJson(rawText) {
    let cleaned = (rawText || '').trim();
    if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
    return JSON.parse(cleaned);
}

async function callAiProvider(config, menuData) {
    const schemaData = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
    const systemPrompt = schemaData.systemPrompt;
    const userPrompt = formatMenuForPrompt(menuData);

    const status = getProviderStatus(config);
    if (!status.configured) {
        const err = new Error('AI_API_NOT_CONFIGURED');
        err.code = 'AI_API_NOT_CONFIGURED';
        throw err;
    }

    if (status.provider === 'gemini') {
        const model = status.model;
        const apiKey = config.GEMINI_API_KEY.trim();
        const urlPath = `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
            systemInstruction: {
                parts: [{ text: systemPrompt }]
            },
            contents: [
                {
                    role: 'user',
                    parts: [{ text: userPrompt }]
                }
            ],
            generationConfig: {
                temperature: 0.35,
                responseMimeType: 'application/json'
            }
        };

        const response = await httpsPostJson('generativelanguage.googleapis.com', urlPath, {}, body);
        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`Gemini API klaida (${response.statusCode}): ${response.text.slice(0, 300)}`);
        }
        const parsed = JSON.parse(response.text);
        const contentText =
            parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!contentText) {
            throw new Error('Gemini API negrąžino analizės teksto.');
        }
        return extractCleanJson(contentText);
    } else {
        const model = status.model;
        const apiKey = config.OPENAI_API_KEY.trim();
        const body = {
            model,
            temperature: 0.35,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ]
        };

        const response = await httpsPostJson(
            'api.openai.com',
            '/v1/chat/completions',
            { Authorization: `Bearer ${apiKey}` },
            body
        );
        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`OpenAI API klaida (${response.statusCode}): ${response.text.slice(0, 300)}`);
        }
        const parsed = JSON.parse(response.text);
        const contentText = parsed?.choices?.[0]?.message?.content || '';
        if (!contentText) {
            throw new Error('OpenAI API negrąžino analizės teksto.');
        }
        return extractCleanJson(contentText);
    }
}

async function callGenericAi(config, systemPrompt, userParts, openaiUserContent) {
    const status = getProviderStatus(config);
    if (!status.configured) {
        const err = new Error('AI_API_NOT_CONFIGURED');
        err.code = 'AI_API_NOT_CONFIGURED';
        throw err;
    }

    if (status.provider === 'gemini') {
        const model = status.model;
        const apiKey = config.GEMINI_API_KEY.trim();
        const urlPath = `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: userParts }],
            generationConfig: {
                temperature: 0.25,
                responseMimeType: 'application/json'
            }
        };
        const response = await httpsPostJson('generativelanguage.googleapis.com', urlPath, {}, body);
        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`Gemini API klaida (${response.statusCode}): ${response.text.slice(0, 300)}`);
        }
        const parsed = JSON.parse(response.text);
        const contentText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!contentText) throw new Error('Gemini API negrąžino analizės teksto.');
        return extractCleanJson(contentText);
    } else {
        const model = status.model;
        const apiKey = config.OPENAI_API_KEY.trim();
        const body = {
            model,
            temperature: 0.25,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: openaiUserContent }
            ]
        };
        const response = await httpsPostJson(
            'api.openai.com',
            '/v1/chat/completions',
            { Authorization: `Bearer ${apiKey}` },
            body
        );
        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`OpenAI API klaida (${response.statusCode}): ${response.text.slice(0, 300)}`);
        }
        const parsed = JSON.parse(response.text);
        const contentText = parsed?.choices?.[0]?.message?.content || '';
        if (!contentText) throw new Error('OpenAI API negrąžino analizės teksto.');
        return extractCleanJson(contentText);
    }
}

async function callFoodAnalysisAi(config, { text, imageBase64, imageMimeType }) {
    const systemPrompt = `Tu esi patikimas mitybos duomenų analizatorius lietuvių kalba.
Tavo užduotis – atpažinti KIEKVIENĄ maisto produktą, patiekalą, kepinį, užkandį, padažą ar gėrimą iš vartotojo teksto ir/arba nuotraukos, nustatyti kiekį gramais (g) arba ml ir apskaičiuoti maistinę vertę (kalorijos kcal, baltymai g, angliavandeniai g, riebalai g, skaidulos g, cukrus g) remiantis standartinėmis USDA/SAM bei populiarių patiekalų sudėties vertėmis.
SVARBU – ATPAŽINK IR GREITĄ / SALDŲ / NESVEIKĄ MAISTĄ:
- Puikiai suprask lietuviškus ir tarptautinius pavadinimus bei šnekamąją kalbą: cinamoninės bandelės (cinnamon roll), submarinas (ilgas sumuštinis / Subway), cheeseburger / čizburgeris, Big Mac, nagetsai, gruzdintos bulvytės (fri), hotdogas / dešrainis, kebabas, pica, kibinas, čeburekas, spurgos, kruasanas, Snickers / Twix / Mars / Kinder, traškučiai (čipsai), guminukai, Rollton / Ramen, energetinis gėrimas (Red Bull / Monster), kola, milkshake, padažai (kečupas, majonezas, česnakinis padažas) ir t. t.
- Taip pat atpažink garnyrus (virti grikiai, ryžiai, bulvės, bulvių košė, makaronai, salotos) ir kiekvieną jų pateik atskirai.
TAISYKLĖS:
1. Jei vartotojas nurodė kelis produktus viename sakinyje (pvz., „cheeseburgeris, 150 g fri bulvyčių ir cinamoninė bandelė“), grąžink KIEKVIENĄ produktą kaip atskirą elementą masyve "items".
2. Jei produkto kiekis nenurodytas arba matomas tik nuotraukoje, nustatyk "quantityEstimated": true ir įrašyk trumpą lietuvišką paaiškinimą į "estimationNote" (pvz., "Kiekis nenurodytas – pateikta vidutinė porcija, galite patikslinti gramus").
3. Grąžink TIK gryną JSON objektą:
{
  "items": [
    {
      "name": "Produkto pavadinimas lietuvių kalba",
      "grams": 150,
      "quantityEstimated": false,
      "estimationNote": "",
      "kcal": 248,
      "protein": 46.5,
      "carbs": 0.0,
      "fat": 5.4,
      "fiber": 0.0,
      "sugar": 0.0
    }
  ],
  "note": "Trumpa pastaba apie analizę (jei reikia)."
}`;

    const userText = text && text.trim()
        ? `Atpažink produktus, jų kiekius ir maistinę vertę iš šio aprašymo: ${text.trim()}`
        : 'Atpažink maisto produktus šioje nuotraukoje, apytiksliai įvertink jų porcijų svorį gramais ir apskaičiuok maistinę vertę.';

    const geminiParts = [{ text: userText }];
    let openaiContent = userText;

    if (imageBase64 && imageMimeType) {
        geminiParts.push({
            inlineData: {
                mimeType: imageMimeType,
                data: imageBase64
            }
        });
        openaiContent = [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: `data:${imageMimeType};base64,${imageBase64}` } }
        ];
    }

    return callGenericAi(config, systemPrompt, geminiParts, openaiContent);
}

async function callNutritionAdvisorAi(config, summaryPayload) {
    const systemPrompt = `Tu esi atsakingas visuomenės sveikatos ir mitybos patarėjas lietuvių kalba.
Analizuok TIK pateiktus anonimizuotus mitybos dienoraščio duomenis (įskaitant valgymo laikus "eatenAt", garnyrus ir greito/saldaus maisto įrašus).
GRIEŽTOS TAISYKLĖS:
1. Remkis TIK užfiksuotais duomenimis. Niekada neišgalvok produktų, laikų ar išvadų, kurių nėra duomenyse.
2. Niekada nediagnozuok ligų ir neteik medicininių diagnozių ar gydymo rekomendacijų.
3. Jei vartotojas yra vaikas arba paauglys (amžius < 18 m.), NIEKADA neteik svorio metimo, kalorijų deficito ar dietų rekomendacijų – kalbėk tik apie subalansuotą, įvairią, augimui palankią mitybą ir paminėk, kad individualius poreikius įvertina kvalifikuotas specialistas.
4. BŪTINAI įvertink VALGYMO LAIKĄ IR REŽIMĄ ("valgymoLaikasIrRezimas"):
   - Ar buvo rytinis valgis / pusryčiai?
   - Ar nebuvo valgoma labai vėlai vakare (pvz., po 21:00), ypač sunkaus, greito ar saldaus maisto (bandelių, burgerių, saldumynų)?
   - Ar valgymo laikai tolygūs per dieną?
   - Jei valgymo laikai nenurodyti – sąžiningai tai paminėk.
5. Jei dienoraštyje yra greito ar saldaus maisto (pvz., cheeseburger, submarinas, cinamoninės bandelės, čipsai, energetiniai gėrimai), nebark, o draugiškai patark, kaip kitą kartą subalansuoti (pvz., pridėti šviežių daržovių, grikių/ryžių garnyro, rinktis vandenį).
6. Grąžink TIK gryną JSON objektą:
{
  "apzvalga": "Trumpa bendra užfiksuotos mitybos apžvalga (2-3 sakiniai).",
  "balansas": "Vertinimas, ar mityba įvairi ir subalansuota pagal užfiksuotus valgius.",
  "valgymoLaikasIrRezimas": "Konkreti valgymo laikų analizė (ryto valgis, tarpai tarp valgių, vėlyvas vakaro valgymas) ir praktiškas patarimas dėl laiko.",
  "trukumai": ["Kokių maistinių medžiagų gali trūkti pagal užfiksuotus duomenis"],
  "baltymaiSkaidulosDarzoves": "Konkretus baltymų, skaidulų ir daržovių vartojimo įvertinimas pagal skaičius.",
  "kituValgiuIdejos": ["Konkreti idėja kitam valgiui 1", "Idėja 2", "Idėja 3"],
  "praktiniaiPasiulymai": ["Praktinis sveikos mitybos pasiūlymas 1", "Pasiūlymas 2", "Pasiūlymas 3"],
  "duomenuPastaba": "Sąžininga pastaba apie tai, kiek dienų/valgių duomenų buvo analizuota ir kad tai nėra medicininė konsultacija."
}`;

    const userPrompt = `ANONIMIZUOTA MITYBOS SUVESTINĖ:\n${JSON.stringify(summaryPayload, null, 2)}`;
    return callGenericAi(config, systemPrompt, [{ text: userPrompt }], userPrompt);
}

function sendJson(res, statusCode, data) {
    const payload = Buffer.from(JSON.stringify(data), 'utf8');
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(payload);
}

function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
    try {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            return res.end();
        }
        const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const pathname = parsedUrl.pathname;

        if (pathname === '/api/status' && req.method === 'GET') {
            const config = loadEnv();
            return sendJson(res, 200, getProviderStatus(config));
        }

        if (pathname === '/api/config' && req.method === 'POST') {
            const bodyText = await readRequestBody(req);
            const body = JSON.parse(bodyText || '{}');
            const provider = (body.provider || 'gemini').toLowerCase();
            const apiKey = (body.apiKey || '').trim();
            const model = (body.model || '').trim();

            if (!apiKey || apiKey.length < 10) {
                return sendJson(res, 400, {
                    error: 'INVALID_KEY',
                    message: 'Įveskite tinkamą API raktą (bent 10 simbolių).'
                });
            }

            const currentConfig = loadEnv();
            if (provider === 'openai') {
                currentConfig.OPENAI_API_KEY = apiKey;
                if (model) currentConfig.OPENAI_MODEL = model;
            } else {
                currentConfig.GEMINI_API_KEY = apiKey;
                if (model) currentConfig.GEMINI_MODEL = model;
            }

            const envLines = [
                '# „Mokyklos mitybos gidas“ – Serverio pusės AI API konfigūracija',
                `GEMINI_API_KEY=${currentConfig.GEMINI_API_KEY || ''}`,
                `GEMINI_MODEL=${currentConfig.GEMINI_MODEL || 'gemini-2.5-flash'}`,
                `OPENAI_API_KEY=${currentConfig.OPENAI_API_KEY || ''}`,
                `OPENAI_MODEL=${currentConfig.OPENAI_MODEL || 'gpt-4o-mini'}`,
                `PORT=${currentConfig.PORT || 8080}`,
                ''
            ];
            fs.writeFileSync(ENV_PATH, envLines.join('\n'), 'utf8');
            return sendJson(res, 200, {
                ok: true,
                message: 'API raktas saugiai išsaugotas serverio .env faile!',
                status: getProviderStatus(loadEnv())
            });
        }

        if (pathname === '/api/analyze' && req.method === 'POST') {
            const config = loadEnv();
            const status = getProviderStatus(config);

            if (!status.configured) {
                return sendJson(res, 503, {
                    error: 'AI_API_NOT_CONFIGURED',
                    message: 'AI API dar nesukonfigūruota serverio pusėje. Pridėkite GEMINI_API_KEY arba OPENAI_API_KEY į serverio .env failą.'
                });
            }

            const bodyText = await readRequestBody(req);
            const body = JSON.parse(bodyText || '{}');
            if (!body || !body.menu) {
                return sendJson(res, 400, {
                    error: 'EMPTY_MENU',
                    message: 'Nepateiktas savaitės valgiaraštis.'
                });
            }

            const analysis = await callAiProvider(config, body.menu);
            return sendJson(res, 200, {
                ok: true,
                provider: status.provider,
                model: status.model,
                analyzedAt: new Date().toISOString(),
                analysis
            });
        }

        if (pathname === '/api/analyze-food' && req.method === 'POST') {
            const config = loadEnv();
            const status = getProviderStatus(config);
            if (!status.configured) {
                return sendJson(res, 503, {
                    error: 'AI_API_NOT_CONFIGURED',
                    message: 'AI API dar nesukonfigūruota serverio pusėje. Pridėkite GEMINI_API_KEY arba OPENAI_API_KEY į serverio .env failą.'
                });
            }
            const bodyText = await readRequestBody(req);
            const body = JSON.parse(bodyText || '{}');
            if (!body || (!body.text && !body.imageBase64)) {
                return sendJson(res, 400, {
                    error: 'EMPTY_FOOD_INPUT',
                    message: 'Įveskite maisto aprašymą arba įkelkite nuotrauką.'
                });
            }
            const result = await callFoodAnalysisAi(config, body);
            return sendJson(res, 200, {
                ok: true,
                provider: status.provider,
                model: status.model,
                result
            });
        }

        if (pathname === '/api/nutrition-advisor' && req.method === 'POST') {
            const config = loadEnv();
            const status = getProviderStatus(config);
            if (!status.configured) {
                return sendJson(res, 503, {
                    error: 'AI_API_NOT_CONFIGURED',
                    message: 'AI API dar nesukonfigūruota serverio pusėje. Pridėkite GEMINI_API_KEY arba OPENAI_API_KEY į serverio .env failą.'
                });
            }
            const bodyText = await readRequestBody(req);
            const body = JSON.parse(bodyText || '{}');
            if (!body || !body.summary) {
                return sendJson(res, 400, {
                    error: 'EMPTY_SUMMARY',
                    message: 'Nepateikti mitybos dienoraščio duomenys.'
                });
            }
            const advice = await callNutritionAdvisorAi(config, body.summary);
            return sendJson(res, 200, {
                ok: true,
                provider: status.provider,
                model: status.model,
                analyzedAt: new Date().toISOString(),
                advice
            });
        }

        // Statinių failų aptarnavimas
        let relPath = pathname === '/' ? '/index.html' : pathname;
        relPath = decodeURIComponent(relPath);
        if (relPath.includes('..') || relPath.startsWith('/.env') || relPath.startsWith('/server')) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Prieiga uždrausta.');
        }

        const filePath = path.join(ROOT_DIR, relPath);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = path.extname(filePath).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'application/octet-stream';
            res.writeHead(200, { 'Content-Type': contentType });
            fs.createReadStream(filePath).pipe(res);
        } else {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Puslapis nerastas.');
        }
    } catch (err) {
        console.error('Serverio klaida:', err);
        sendJson(res, 500, {
            error: err.code || 'SERVER_ERROR',
            message: err.message || 'Įvyko netikėta serverio klaida.'
        });
    }
});

const initialConfig = loadEnv();
const PORT = Number(initialConfig.PORT) || 8080;
server.listen(PORT, '127.0.0.1', () => {
    const status = getProviderStatus(initialConfig);
    console.log('==============================================================');
    console.log(' 🥗 „Mokyklos mitybos gidas“ (STEAM: Pijus, Ignas, Dominykas)');
    console.log(` 🌐 Svetainė veikia adresu: http://localhost:${PORT}`);
    console.log(
        status.configured
            ? ` 🤖 AI API prijungta (${status.provider.toUpperCase()} – ${status.model})`
            : ' ⚠️  AI API dar nesukonfigūruota (.env faile nėra API rakto)'
    );
    console.log('==============================================================');
});
