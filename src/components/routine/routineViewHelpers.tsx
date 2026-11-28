import type { ReactNode } from 'react';

/** Converts `*bold*` WhatsApp formatting into `<strong>` elements for previewing. */
export function renderWhatsAppPreview(text: string): ReactNode[] {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1F1F]">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/** Normalizes units, markdown, and emojis before sending text to Web Speech API. */
export function preprocessSpeechText(raw: string): string {
  return raw
    .replace(/µg\/m³/g, 'micrograms per cubic meter')
    .replace(/\*/g, '')
    .replace(/\bAQI\b/g, 'A Q I')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[\uFE00-\uFE0F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
