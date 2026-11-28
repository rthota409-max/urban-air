const GEMINI_PROXY_URL = '/api/gemini';
const BACKOFF_DELAYS_MS = [1000, 2000] as const;
const AI_TIMEOUT_MS = 25000;
const DIRECT_DEV_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
  'gemini-3.5-flash',
  'gemini-2.5-pro',
] as const;

function getDirectDevApiKey(): string {
  if (!import.meta.env.DEV) return '';
  return (
    (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? ''
  );
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function createLinkedTimeoutSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal
): {
  signal: AbortSignal;
  clearTimeoutTimer: () => void;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    clearTimeoutTimer: () => window.clearTimeout(timer),
    cleanup: () => {
      window.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

async function callDirectDevGemini(
  requestBody: Record<string, unknown>,
  externalSignal?: AbortSignal
): Promise<string> {
  const apiKey = getDirectDevApiKey();
  if (!apiKey) {
    throw new Error('Urban Air Assistant is temporarily unavailable.');
  }

  const baseGenConfig =
    (requestBody.generationConfig as Record<string, unknown> | undefined) ?? {};

  for (const model of DIRECT_DEV_MODELS) {
    const configsToTry = [
      { ...baseGenConfig, thinkingConfig: { thinkingBudget: 0 } },
      baseGenConfig,
    ];

    for (const genConfig of configsToTry) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: linked.signal,
          body: JSON.stringify({ ...requestBody, generationConfig: genConfig }),
        });

        if (res.status === 400 || res.status === 429 || res.status === 503) {
          continue;
        }
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      } finally {
        linked.cleanup();
      }
    }
  }

  throw new Error('Urban Air Assistant is busy right now.');
}

async function streamDirectDevGemini(
  requestBody: Record<string, unknown>,
  onChunk: (partialFullText: string) => void,
  externalSignal?: AbortSignal
): Promise<string> {
  const apiKey = getDirectDevApiKey();
  if (!apiKey) {
    throw new Error('Urban Air Assistant is temporarily unavailable.');
  }

  const baseGenConfig =
    (requestBody.generationConfig as Record<string, unknown> | undefined) ?? {};

  for (const model of DIRECT_DEV_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
    const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: linked.signal,
        body: JSON.stringify({
          ...requestBody,
          generationConfig: {
            ...baseGenConfig,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !res.body || !contentType.includes('text/event-stream')) {
        continue;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let fullText = '';
      let firstTokenSeen = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr) as {
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string }> };
              }>;
            };
            const delta = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
            if (delta) {
              if (!firstTokenSeen) {
                firstTokenSeen = true;
                linked.clearTimeoutTimer();
              }
              fullText += delta;
              onChunk(fullText);
            }
          } catch {
            // Ignore partial SSE JSON
          }
        }
      }

      const trimmed = fullText.trim();
      if (trimmed) return trimmed;
    } finally {
      linked.cleanup();
    }
  }

  throw new Error('Urban Air Assistant is busy right now.');
}

export async function callGeminiWithFallback(
  requestBody: Record<string, unknown>,
  externalSignal?: AbortSignal
): Promise<string> {
  let lastTransientStatus = 0;

  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await waitWithSignal(BACKOFF_DELAYS_MS[attempt - 1], externalSignal);
    }

    const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

    try {
      const response = await fetch(GEMINI_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: linked.signal,
        body: JSON.stringify({
          model: 'gemini-2.5-flash-lite',
          stream: false,
          ...requestBody,
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      // In local dev, if /api/gemini returns HTML or 404, fall back to VITE_GEMINI_API_KEY
      if (
        import.meta.env.DEV &&
        (response.status === 404 || !contentType.includes('application/json'))
      ) {
        return await callDirectDevGemini(requestBody, externalSignal);
      }

      if (response.status === 429 || response.status === 503) {
        lastTransientStatus = response.status;
        continue;
      }

      if (!response.ok || !contentType.includes('application/json')) {
        throw new Error('Urban Air Assistant is temporarily unavailable.');
      }

      const payload = (await response.json()) as {
        text?: string;
        error?: string;
      };
      const text = payload.text?.trim();
      if (!text) {
        throw new Error(
          payload.error || 'Urban Air Assistant returned an empty response.'
        );
      }

      return text;
    } catch (err) {
      if ((err as Error).name === 'AbortError' && externalSignal?.aborted) {
        throw err;
      }
      if (import.meta.env.DEV && getDirectDevApiKey()) {
        return await callDirectDevGemini(requestBody, externalSignal);
      }
      if (attempt === BACKOFF_DELAYS_MS.length) {
        throw err;
      }
    } finally {
      linked.cleanup();
    }
  }

  if (lastTransientStatus === 429 || lastTransientStatus === 503) {
    throw new Error('Urban Air Assistant is busy right now.');
  }

  throw new Error('Urban Air Assistant is temporarily unavailable.');
}

export async function streamGeminiWithFallback(
  requestBody: Record<string, unknown>,
  onChunk: (partialFullText: string) => void,
  externalSignal?: AbortSignal
): Promise<string> {
  let lastTransientStatus = 0;

  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await waitWithSignal(BACKOFF_DELAYS_MS[attempt - 1], externalSignal);
    }

    const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

    try {
      const response = await fetch(GEMINI_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: linked.signal,
        body: JSON.stringify({
          model: 'gemini-2.5-flash-lite',
          stream: true,
          ...requestBody,
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (
        import.meta.env.DEV &&
        (response.status === 404 || !contentType.includes('text/event-stream'))
      ) {
        return await streamDirectDevGemini(
          requestBody,
          onChunk,
          externalSignal
        );
      }

      if (response.status === 429 || response.status === 503) {
        lastTransientStatus = response.status;
        continue;
      }

      if (
        !response.ok ||
        !response.body ||
        !contentType.includes('text/event-stream')
      ) {
        throw new Error('Urban Air Assistant is temporarily unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let fullText = '';
      let firstTokenSeen = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(jsonStr) as {
              text?: string;
              error?: string;
            };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              if (!firstTokenSeen) {
                firstTokenSeen = true;
                linked.clearTimeoutTimer();
              }
              fullText += parsed.text;
              onChunk(fullText);
            }
          } catch (parseErr) {
            if (
              parseErr instanceof Error &&
              !parseErr.message.includes('JSON')
            ) {
              throw parseErr;
            }
          }
        }
      }

      const trimmed = fullText.trim();
      if (!trimmed) {
        throw new Error('Urban Air Assistant returned an empty response.');
      }
      return trimmed;
    } catch (err) {
      if ((err as Error).name === 'AbortError' && externalSignal?.aborted) {
        throw err;
      }
      if (import.meta.env.DEV && getDirectDevApiKey()) {
        return await streamDirectDevGemini(
          requestBody,
          onChunk,
          externalSignal
        );
      }
      if (attempt === BACKOFF_DELAYS_MS.length) {
        throw err;
      }
    } finally {
      linked.cleanup();
    }
  }

  if (lastTransientStatus === 429 || lastTransientStatus === 503) {
    throw new Error('Urban Air Assistant is busy right now.');
  }

  throw new Error('Urban Air Assistant is temporarily unavailable.');
}
