const GEMINI_PROXY_URL = '/api/gemini';
const BACKOFF_DELAYS_MS = [1000, 2000] as const;
const AI_TIMEOUT_MS = 12000;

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
          model: 'gemini-2.5-flash',
          stream: false,
          ...requestBody,
        }),
      });

      if (response.status === 429 || response.status === 503) {
        lastTransientStatus = response.status;
        continue;
      }

      if (!response.ok) {
        throw new Error('Urban Air Assistant is temporarily unavailable.');
      }

      const payload = (await response.json()) as { text?: string; error?: string };
      const text = payload.text?.trim();
      if (!text) {
        throw new Error(
          payload.error || 'Urban Air Assistant returned an empty response.'
        );
      }

      return text;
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
          model: 'gemini-2.5-flash',
          stream: true,
          ...requestBody,
        }),
      });

      if (response.status === 429 || response.status === 503) {
        lastTransientStatus = response.status;
        continue;
      }

      if (!response.ok || !response.body) {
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
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              // Re-throw explicit proxy error payloads
              if (!parseErr.message.includes('JSON')) {
                throw parseErr;
              }
            }
          }
        }
      }

      const trimmed = fullText.trim();
      if (!trimmed) {
        throw new Error('Urban Air Assistant returned an empty response.');
      }
      return trimmed;
    } finally {
      linked.cleanup();
    }
  }

  if (lastTransientStatus === 429 || lastTransientStatus === 503) {
    throw new Error('Urban Air Assistant is busy right now.');
  }

  throw new Error('Urban Air Assistant is temporarily unavailable.');
}
