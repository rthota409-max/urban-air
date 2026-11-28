const GEMINI_API_KEY =
  (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';

const GEMINI_MODEL_CHAIN = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
] as const;

const BACKOFF_DELAYS_MS = [2000, 4000] as const;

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

export async function callGeminiWithFallback(
  requestBody: Record<string, unknown>,
  signal?: AbortSignal
): Promise<string> {
  let lastTransientStatus = 0;

  // Up to 2 automatic retries with 2s and 4s exponential backoff on 429/503
  for (let attempt = 0; attempt <= BACKOFF_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await waitWithSignal(BACKOFF_DELAYS_MS[attempt - 1], signal);
    }

    for (const model of GEMINI_MODEL_CHAIN) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal,
        body: JSON.stringify(requestBody),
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
    }
  }

  if (lastTransientStatus === 429 || lastTransientStatus === 503) {
    throw new Error('Urban Air Assistant is busy right now.');
  }

  throw new Error('Urban Air Assistant is temporarily unavailable.');
}
