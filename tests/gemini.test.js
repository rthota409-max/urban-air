import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const generateContentMock = vi.fn();
const generateContentStreamMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: generateContentMock,
      generateContentStream: generateContentStreamMock,
    };
  },
}));

import handler from '../api/gemini.js';

function createMockReq({
  method = 'POST',
  body = { contents: [{ role: 'user', parts: [{ text: 'Hello' }] }] },
  ip = '10.0.0.1',
} = {}) {
  return {
    method,
    body,
    headers: { 'x-forwarded-for': ip },
    socket: { remoteAddress: ip },
  };
}

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    jsonBody: null,
    chunks: [],
    ended: false,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.jsonBody = payload;
      this.ended = true;
      return this;
    },
    write(chunk) {
      this.chunks.push(chunk);
    },
    end() {
      this.ended = true;
    },
  };
  return res;
}

describe('/api/gemini serverless proxy', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-server-key';
    generateContentMock.mockReset();
    generateContentStreamMock.mockReset();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
  });

  it('rejects unsupported HTTP methods with 405', async () => {
    const req = createMockReq({ method: 'PUT' });
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(405);
    expect(res.jsonBody.error).toBe('Method not allowed.');
  });

  it('returns { live: true } on GET when GEMINI_API_KEY is configured', async () => {
    const req = createMockReq({ method: 'GET' });
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({ live: true });
  });

  it('returns 503 when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    const req = createMockReq({ method: 'POST' });
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(503);
  });

  it('rejects payloads exceeding 64 KB with 413', async () => {
    const oversized = 'x'.repeat(70 * 1024);
    const req = createMockReq({
      method: 'POST',
      body: { contents: [{ role: 'user', parts: [{ text: oversized }] }] },
      ip: '10.0.0.2',
    });
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(413);
  });

  it('falls back to the next priority model when the first model fails transiently', async () => {
    generateContentMock
      .mockRejectedValueOnce(
        Object.assign(new Error('429 quota exceeded'), { status: 429 })
      )
      .mockResolvedValueOnce({ text: 'Clean air response' });

    const req = createMockReq({ method: 'POST', ip: '10.0.0.3' });
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody.text).toBe('Clean air response');
    expect(res.jsonBody.model).toBe('gemini-3.5-flash-lite');
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it('enforces per-IP rate limiting after 120 requests', async () => {
    generateContentMock.mockResolvedValue({ text: 'OK' });
    const testIp = '10.0.0.99';

    for (let i = 0; i < 120; i++) {
      const req = createMockReq({ method: 'POST', ip: testIp });
      const res = createMockRes();
      await handler(req, res);
      expect(res.statusCode).toBe(200);
    }

    const blockedReq = createMockReq({ method: 'POST', ip: testIp });
    const blockedRes = createMockRes();
    await handler(blockedReq, blockedRes);
    expect(blockedRes.statusCode).toBe(429);
  });
});
