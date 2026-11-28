import type { ReactNode } from 'react';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { UserProfile } from '../../types/profile';

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1F1F]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/** Renders simple bulleted and bolded markdown from Gemini chat responses. */
export function FormattedMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: Array<
    { type: 'paragraph'; text: string } | { type: 'list'; items: string[] }
  > = [];

  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      currentList.push(bulletMatch[1]);
    } else {
      flushList();
      blocks.push({ type: 'paragraph', text: line });
    }
  }
  flushList();

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-[#1F1F1F]">
      {blocks.map((block, idx) =>
        block.type === 'list' ? (
          <ul key={idx} className="list-disc space-y-1.5 pl-5">
            {block.items.map((item, itemIdx) => (
              <li key={itemIdx}>{renderInlineBold(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{renderInlineBold(block.text)}</p>
        )
      )}
    </div>
  );
}

/** Generates 4 personalized quick-prompt suggestions tailored to the user's profile. */
export function buildDynamicQuickPrompts(profile: UserProfile): string[] {
  const prompts: string[] = [];

  if (profile.profession === 'Student') {
    prompts.push(
      profile.outdoorSports === 'Yes'
        ? 'Is it safe for my commute and outdoor sports today?'
        : 'Is it safe for my campus commute today?'
    );
  } else if (
    profile.maritalStatus === 'Married' &&
    profile.hasChildren === 'Yes'
  ) {
    prompts.push('Is it safe for my kids to play outside today?');
  } else if (profile.profession === 'Athlete / Regular Outdoor Exerciser') {
    prompts.push('Is it safe for an outdoor workout today?');
  } else {
    prompts.push('Should I commute or go outside today?');
  }

  const hasHealthCondition =
    profile.healthSensitivities.length > 0 &&
    !profile.healthSensitivities.includes(NONE_HEALTH_OPTION);

  if (hasHealthCondition) {
    prompts.push('Do I need a mask or inhaler precautions today?');
  } else {
    prompts.push('Any precautions for my daily routine?');
  }

  prompts.push("What food or drinks help with today's air?");
  prompts.push('When is the cleanest time to open windows?');
  return prompts;
}
