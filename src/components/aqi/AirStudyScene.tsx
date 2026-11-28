import type { AqiStandard } from '../../types/aqi';
import { getAqiCategory } from '../../utils/aqiAdvisory';

interface AirStudySceneProps {
  aqi: number | '-';
  standard: AqiStandard;
}

export function AirStudyScene({ aqi, standard }: AirStudySceneProps) {
  const category = getAqiCategory(aqi, standard);
  const numericAqi = typeof aqi === 'number' && !Number.isNaN(aqi) ? aqi : 40;

  const isGood = category.severityLevel === 'good';
  const isModerate = category.severityLevel === 'moderate';
  const isSensitive = category.severityLevel === 'sensitive';
  const needsMask =
    category.severityLevel === 'unhealthy' ||
    category.severityLevel === 'severe';

  // Tree foliage palette reacts to AQI quality
  const leafDark = isGood
    ? '#1E8E3E'
    : isModerate
      ? '#4E9F52'
      : isSensitive
        ? '#B89B3C'
        : '#9E7B66';

  const leafMid = isGood
    ? '#34A853'
    : isModerate
      ? '#6BBF59'
      : isSensitive
        ? '#D9B44A'
        : '#B58E7A';

  const leafLight = isGood
    ? '#81C995'
    : isModerate
      ? '#A8DAB5'
      : isSensitive
        ? '#EAD282'
        : '#D2B5A5';

  // Subtle sweat/concern or sparkle mood
  const hairSpeed = numericAqi > 150 ? '4.2s' : '2.6s';

  return (
    <div
      className="relative flex items-center justify-center sm:justify-end"
      aria-label="Illustration of a student at a study table beside a tree reacting to current air quality"
    >
      <svg
        viewBox="0 0 230 165"
        className="h-[142px] w-[205px] sm:h-[154px] sm:w-[220px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Tree beside the study table (eye-level view) */}
        <g className="ua-branch-sway">
          {/* Trunk & Branches */}
          <path
            d="M174 146 L174 96 M174 114 L158 96 M174 106 L192 90"
            stroke="#7A5C48"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Canopy Back Layer */}
          <g className="ua-leaf-sway-b">
            <circle cx="156" cy="84" r="20" fill={leafDark} fillOpacity="0.88" />
            <circle cx="192" cy="82" r="21" fill={leafDark} fillOpacity="0.88" />
            <circle cx="175" cy="62" r="23" fill={leafDark} fillOpacity="0.92" />
          </g>

          {/* Canopy Mid & Front Layers */}
          <g className="ua-leaf-sway-a">
            <circle cx="163" cy="76" r="18" fill={leafMid} />
            <circle cx="187" cy="74" r="18" fill={leafMid} />
            <circle cx="175" cy="56" r="19" fill={leafLight} fillOpacity="0.95" />
            <circle cx="152" cy="88" r="12" fill={leafLight} fillOpacity="0.85" />
            <circle cx="197" cy="86" r="13" fill={leafLight} fillOpacity="0.85" />
          </g>

          {/* Falling / drifting leaf */}
          <ellipse
            cx="144"
            cy="68"
            rx="3.8"
            ry="2"
            transform="rotate(-22 144 68)"
            fill={leafMid}
            className="ua-mote"
          />
        </g>

        {/* Boy sitting at study table (Front / Eye-Shot Angle) */}
        {/* Chair backrest behind shoulders */}
        <rect
          x="52"
          y="96"
          width="52"
          height="38"
          rx="10"
          fill="#D3E3FD"
          stroke="#0B57D0"
          strokeOpacity="0.25"
          strokeWidth="1.5"
        />

        {/* Shoulders / Shirt (front view) */}
        <path
          d="M46 138 C46 116 60 108 78 108 C96 108 110 116 110 138 Z"
          fill="#0B57D0"
        />
        {/* Collar */}
        <path
          d="M68 109 L78 118 L88 109"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Neck */}
        <rect x="72" y="96" width="12" height="14" rx="5" fill="#F2C6A0" />

        {/* Ears */}
        <circle cx="55" cy="77" r="5" fill="#EBB88F" />
        <circle cx="101" cy="77" r="5" fill="#EBB88F" />

        {/* Head (Front Eye-Level) */}
        <rect
          x="57"
          y="51"
          width="42"
          height="47"
          rx="20"
          fill="#F6D0B1"
        />

        {/* Back Hair Base */}
        <path
          d="M56 72 C56 52 66 44 78 44 C90 44 100 52 100 72 C97 62 90 56 78 56 C66 56 59 62 56 72 Z"
          fill="#2D2A2E"
        />

        {/* Animated Moving Hair Strands (always moving gently in the breeze) */}
        <g
          className="ua-hair-sway"
          style={{ animationDuration: hairSpeed }}
        >
          <path
            d="M59 60 C64 44 78 40 93 48 C87 48 83 52 79 55 C74 52 67 54 59 60 Z"
            fill="#2D2A2E"
          />
          <path
            d="M72 47 C80 39 92 40 99 47 C93 48 86 49 78 52 Z"
            fill="#3C383D"
          />
          <path
            d="M84 48 C93 43 102 46 106 53 C99 52 93 52 87 55 Z"
            fill="#2D2A2E"
          />
        </g>

        {/* Eyes & Eyebrows (reaction changes with AQI) */}
        {isGood || isModerate ? (
          <>
            <circle cx="69" cy="74" r="2.4" fill="#1F1F1F" />
            <circle cx="87" cy="74" r="2.4" fill="#1F1F1F" />
            <path
              d="M64 67 Q69 65 73 67"
              stroke="#2D2A2E"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M83 67 Q87 65 92 67"
              stroke="#2D2A2E"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Slightly squinted / concerned eyes */}
            <path
              d="M65 74 Q69 72 73 74"
              stroke="#1F1F1F"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M83 74 Q87 72 91 74"
              stroke="#1F1F1F"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M64 68 L73 66"
              stroke="#2D2A2E"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M92 68 L83 66"
              stroke="#2D2A2E"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Nose */}
        <path
          d="M78 76 L77 81 L80 82"
          stroke="#D4A27D"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Mouth or Protective Mask based on AQI */}
        {needsMask ? (
          <g>
            {/* Mask ear straps */}
            <path
              d="M57 79 L64 83 M99 79 L92 83"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Clean N95 / Medical Mask */}
            <path
              d="M63 82 C68 79 88 79 93 82 L91 94 C85 98 71 98 65 94 Z"
              fill="#FFFFFF"
              stroke="#0B57D0"
              strokeOpacity="0.45"
              strokeWidth="1.4"
            />
            <path
              d="M68 87 H88"
              stroke="#D3E3FD"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        ) : isGood ? (
          <path
            d="M71 86 Q78 92 85 86"
            stroke="#A85D44"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : isModerate ? (
          <path
            d="M72 87 Q78 89 84 87"
            stroke="#A85D44"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M72 89 Q78 85 84 89"
            stroke="#A85D44"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}

        {/* Study Table (Foreground Eye-Level) */}
        <rect
          x="18"
          y="136"
          width="124"
          height="10"
          rx="4"
          fill="#E8EAED"
          stroke="#C4C7C5"
          strokeWidth="1.2"
        />
        {/* Table legs */}
        <rect x="28" y="146" width="6" height="16" rx="2" fill="#C4C7C5" />
        <rect x="126" y="146" width="6" height="16" rx="2" fill="#C4C7C5" />

        {/* Open Study Book on Table */}
        <path
          d="M54 136 L77 132 L78 136 L54 136 Z"
          fill="#FFFFFF"
          stroke="#747775"
          strokeWidth="1.1"
        />
        <path
          d="M102 136 L79 132 L78 136 L102 136 Z"
          fill="#FFFFFF"
          stroke="#747775"
          strokeWidth="1.1"
        />
        {/* Hands resting near book */}
        <circle cx="56" cy="135" r="4.5" fill="#F6D0B1" />
        <circle cx="100" cy="135" r="4.5" fill="#F6D0B1" />

        {/* Small Pen Holder / Mug on Table */}
        <rect
          x="32"
          y="124"
          width="11"
          height="12"
          rx="2.5"
          fill="#D3E3FD"
          stroke="#0B57D0"
          strokeOpacity="0.4"
          strokeWidth="1"
        />
        <line
          x1="36"
          y1="118"
          x2="37"
          y2="124"
          stroke="#0B57D0"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Ground line */}
        <line
          x1="12"
          y1="162"
          x2="215"
          y2="162"
          stroke="#E3E3E3"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
