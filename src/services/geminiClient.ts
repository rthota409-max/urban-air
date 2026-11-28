const GEMINI_API_KEY =
  (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';

const GEMINI_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
] as const;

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

function withNoThinkingConfig(
  requestBody: Record<string, unknown>
): Record<string, unknown> {
  const existingGenConfig =
    (requestBody.generationConfig as Record<string, unknown> | undefined) ?? {};
  return {
    ...requestBody,
    generationConfig: {
      ...existingGenConfig,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };
}

export async function callGeminiWithFallback(
  requestBody: Record<string, unknown>,
  externalSignal?: AbortSignal
): Promise<string> {
  const bodyWithNoThinking = withNoThinkingConfig(requestBody);
  let lastTransientStatus = 0;

  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await waitWithSignal(BACKOFF_DELAYS_MS[attempt - 1], externalSignal);
    }

    for (const model of GEMINI_MODEL_CHAIN) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: linked.signal,
          body: JSON.stringify(bodyWithNoThinking),
        });

        if (
          response.status === 429 ||
          response.status === 404 ||
          response.status === 503
        ) {
          lastTransientStatus = response.status;
          continue;
        }

        if (!response.ok) {
          throw new Error('Urban Air Assistant is temporarily unavailable.');
        }

        const payload = (await response.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string }>;
            };
          }>;
        };

        const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!text) {
          throw new Error('Urban Air Assistant returned an empty response.');
        }

        return text;
      } finally {
        linked.cleanup();
      }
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
  const bodyWithNoThinking = withNoThinkingConfig(requestBody);
  let lastTransientStatus = 0;

  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await waitWithSignal(BACKOFF_DELAYS_MS[attempt - 1], externalSignal);
    }

    for (const model of GEMINI_MODEL_CHAIN) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${GEMINI_API_KEY}`;
      const linked = createLinkedTimeoutSignal(AI_TIMEOUT_MS, externalSignal);

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: linked.signal,
          body: JSON.stringify(bodyWithNoThinking),
        });

        if (
          response.status === 429 ||
          response.status === 404 ||
          response.status === 503
        ) {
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
                candidates?: Array<{
                  content?: {
                    parts?: Array<{ text?: string }>;
                  };
                }>;
              };
              const delta = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
              if (delta) {
                if (!firstTokenSeen) {
                  firstTokenSeen = true;
                  // Clear time-to-first-token timeout once streaming starts
                  linked.clearTimeoutTimer();
                }
                fullText += delta;
                onChunk(fullText);
              }
            } catch {
              // Ignore partial SSE JSON frames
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
  }

  if (lastTransientStatus === 429 || lastTransientStatus === 503) {
    throw new Error('Urban Air Assistant is busy right now.');
  }

  throw new Error('Urban Air Assistant is temporarily unavailable.');
}
