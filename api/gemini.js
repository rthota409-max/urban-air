import { GoogleGenAI } from '@google/genai';

const ALLOWED_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
  'gemini-3.5-flash',
  'gemini-2.5-pro',
];
const MAX_BODY_BYTES = 64 * 1024;
const MAX_SYSTEM_INSTRUCTION_CHARS = 16000;
const MAX_OUTPUT_TOKENS_CAP = 2048;
const ALLOWED_GEN_CONFIG_KEYS = [
  'temperature',
  'topP',
  'topK',
  'maxOutputTokens',
  'responseMimeType',
  'responseSchema',
];
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQ = 120;

// Lightweight per-IP rate limiter per warm serverless instance
const ipRateMap = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = ipRateMap.get(ip);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    ipRateMap.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQ) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isTransientError(err) {
  const status = err?.status ?? err?.code ?? 0;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 503 ||
    status === 504 ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('empty response') ||
    msg.includes('overloaded')
  );
}

function sanitizeGenerationConfig(rawConfig) {
  if (!rawConfig || typeof rawConfig !== 'object') return {};
  const sanitized = {};
  for (const key of ALLOWED_GEN_CONFIG_KEYS) {
    if (key in rawConfig && rawConfig[key] !== undefined) {
      sanitized[key] = rawConfig[key];
    }
  }
  if (sanitized.maxOutputTokens !== undefined) {
    const parsed = Number(sanitized.maxOutputTokens);
    sanitized.maxOutputTokens = Number.isFinite(parsed)
      ? Math.min(Math.max(1, Math.floor(parsed)), MAX_OUTPUT_TOKENS_CAP)
      : MAX_OUTPUT_TOKENS_CAP;
  }
  return sanitized;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    const serialized = JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request payload too large.'), {
        statusCode: 413,
      });
    }
    return req.body;
  }

  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request payload too large.'), {
        statusCode: 413,
      });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (req.method === 'GET') {
    res.status(200).json({ live: Boolean(apiKey) });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  if (!apiKey) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
    });
    return;
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.status(429).json({
      error: 'Too many requests. Please wait a minute and try again.',
    });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const code = err?.statusCode === 413 ? 413 : 400;
    res.status(code).json({ error: 'Invalid or oversized request body.' });
    return;
  }

  const requestedModel =
    typeof body.model === 'string' && ALLOWED_MODELS.includes(body.model)
      ? body.model
      : ALLOWED_MODELS[0];

  const modelsToTry =
    requestedModel === ALLOWED_MODELS[0]
      ? [...ALLOWED_MODELS]
      : [requestedModel, ...ALLOWED_MODELS.filter((m) => m !== requestedModel)];

  const stream = Boolean(body.stream);
  const contents = body.contents;
  if (!contents) {
    res.status(400).json({ error: 'Missing contents in request body.' });
    return;
  }

  if (
    body.systemInstruction &&
    JSON.stringify(body.systemInstruction).length > MAX_SYSTEM_INSTRUCTION_CHARS
  ) {
    res
      .status(400)
      .json({ error: 'System instruction exceeds maximum allowed length.' });
    return;
  }

  const baseConfig = {
    ...sanitizeGenerationConfig(body.generationConfig),
    ...(body.systemInstruction
      ? { systemInstruction: body.systemInstruction }
      : {}),
  };

  const ai = new GoogleGenAI({ apiKey });

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    let lastErr = null;
    for (const model of modelsToTry) {
      try {
        const streamResp = await ai.models.generateContentStream({
          model,
          contents,
          config: baseConfig,
        });

        for await (const chunk of streamResp) {
          const text = chunk?.text;
          if (text) {
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        }
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      } catch (err) {
        lastErr = err;
        if (!isTransientError(err)) break;
      }
    }

    const status = isTransientError(lastErr) ? 429 : 500;
    res.write(
      `data: ${JSON.stringify({
        error:
          status === 429
            ? 'Urban Air Assistant is busy right now.'
            : 'Unable to complete response.',
      })}\n\n`
    );
    res.write('data: [DONE]\n\n');
    res.end();
    return;
  }

  let lastErr = null;
  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: baseConfig,
      });

      const text = response?.text?.trim();
      if (!text) {
        throw new Error('Empty response from model.');
      }

      res.status(200).json({ text, model });
      return;
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) break;
    }
  }

  const status = isTransientError(lastErr) ? 429 : 502;
  res.status(status).json({
    error:
      status === 429
        ? 'Urban Air Assistant is busy right now.'
        : 'AI service is temporarily unavailable.',
  });
}
