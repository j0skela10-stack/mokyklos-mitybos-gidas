const https = require('https');
const fs = require('fs');
const path = require('path');

function getConfig() {
    return {
        GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
        GEMINI_MODEL: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
        OPENAI_API_KEY: (process.env.OPENAI_API_KEY || '').trim(),
        OPENAI_MODEL: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim()
    };
}

function getProviderStatus(config = getConfig()) {
    const hasGemini = config.GEMINI_API_KEY.length > 10;
    const hasOpenAI = config.OPENAI_API_KEY.length > 10;
    let provider = null;
    let model = null;

    if (hasGemini) {
        provider = 'gemini';
        model = config.GEMINI_MODEL || 'gemini-2.5-flash';
    } else if (hasOpenAI) {
        provider = 'openai';
        model = config.OPENAI_MODEL || 'gpt-4o-mini';
    }

    return {
        serverRunning: true,
        platform: 'vercel',
        configured: hasGemini || hasOpenAI,
        provider,
        model
    };
}

function setCors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-store');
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
                    resolve({
                        statusCode: res.statusCode,
                        text: Buffer.concat(chunks).toString('utf8')
                    });
                });
            }
        );
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

function extractCleanJson(rawText) {
    let cleaned = String(rawText || '').trim();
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

async function callGenericAi(systemPrompt, geminiParts, openaiContent, temperature = 0.25) {
    const config = getConfig();
    const status = getProviderStatus(config);
    if (!status.configured) {
        const err = new Error('AI_API_NOT_CONFIGURED');
        err.code = 'AI_API_NOT_CONFIGURED';
        throw err;
    }

    if (status.provider === 'gemini') {
        const urlPath = `/v1beta/models/${encodeURIComponent(status.model)}:generateContent?key=${encodeURIComponent(config.GEMINI_API_KEY)}`;
        const body = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: geminiParts }],
            generationConfig: {
                temperature,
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
        return { data: extractCleanJson(contentText), status };
    } else {
        const body = {
            model: status.model,
            temperature,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: openaiContent }
            ]
        };
        const response = await httpsPostJson(
            'api.openai.com',
            '/v1/chat/completions',
            { Authorization: `Bearer ${config.OPENAI_API_KEY}` },
            body
        );
        if (response.statusCode < 200 || response.statusCode >= 300) {
            throw new Error(`OpenAI API klaida (${response.statusCode}): ${response.text.slice(0, 300)}`);
        }
        const parsed = JSON.parse(response.text);
        const contentText = parsed?.choices?.[0]?.message?.content || '';
        if (!contentText) throw new Error('OpenAI API negrąžino analizės teksto.');
        return { data: extractCleanJson(contentText), status };
    }
}

function readSchemaPrompt() {
    const schemaPath = path.join(process.cwd(), 'ai-schema.json');
    const schemaData = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    return schemaData.systemPrompt;
}

module.exports = {
    getConfig,
    getProviderStatus,
    setCors,
    callGenericAi,
    readSchemaPrompt
};
