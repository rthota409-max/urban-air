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

  const hairSpeed = numericAqi > 150 ? '4.2s' : '2.6s';

  return (
    <div
      className="relative flex items-center justify-center sm:justify-end"
      aria-label="Illustration of a student at a study table beside a tall tree reacting to current air quality"
    >
      <svg
        viewBox="0 0 260 180"
        className="h-[155px] w-[225px] sm:h-[168px] sm:w-[244px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Tall Tree beside the study table (much taller than the boy) */}
        <g className="ua-branch-sway">
          {/* Tapered Trunk & Branches */}
          <path
            d="M188 168 L190 92 L196 92 L198 168 Z"
            fill="#7A5C48"
          />
          <path
            d="M192 114 L168 88 M194 102 L218 78 M192 88 L184 62"
            stroke="#7A5C48"
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Lush Layered Canopy (back) */}
          <g className="ua-leaf-sway-b">
            <circle cx="162" cy="74" r="26" fill={leafDark} fillOpacity="0.9" />
            <circle cx="222" cy="70" r="27" fill={leafDark} fillOpacity="0.9" />
            <circle cx="192" cy="42" r="32" fill={leafDark} fillOpacity="0.95" />
          </g>

          {/* Lush Layered Canopy (mid & highlight) */}
          <g className="ua-leaf-sway-a">
            <circle cx="174" cy="64" r="24" fill={leafMid} />
            <circle cx="212" cy="60" r="24" fill={leafMid} />
            <circle cx="192" cy="36" r="26" fill={leafLight} fillOpacity="0.95" />
            <circle cx="154" cy="82" r="16" fill={leafLight} fillOpacity="0.88" />
            <circle cx="228" cy="78" r="17" fill={leafLight} fillOpacity="0.88" />
            <circle cx="192" cy="68" r="22" fill={leafMid} fillOpacity="0.92" />
          </g>

          {/* Gently drifting leaf */}
          <ellipse
            cx="140"
            cy="56"
            rx="4"
            ry="2.2"
            transform="rotate(-24 140 56)"
            fill={leafMid}
            className="ua-mote"
          />
        </g>

        {/* Boy sitting at study table (Smaller than tree, natural eye-level proportions) */}
        {/* Chair backrest */}
        <rect
          x="45"
          y="118"
          width="38"
          height="28"
          rx="8"
          fill="#D3E3FD"
          stroke="#0B57D0"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />

        {/* Torso & Sleeves (clean modern hoodie/sweater) */}
        <path
          d="M41 149 C41 131 50 124 64 124 C78 124 87 131 87 149 Z"
          fill="#0B57D0"
        />
        {/* Subtle collar */}
        <path
          d="M57 125 Q64 131 71 125"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Short natural neck */}
        <rect x="60" y="117" width="8" height="9" rx="3.5" fill="#EAC09E" />

        {/* Ears */}
        <circle cx="51" cy="105" r="3" fill="#E5B692" />
        <circle cx="77" cy="105" r="3" fill="#E5B692" />

        {/* Head (natural proportioned oval) */}
        <path
          d="M52 98 C52 88 57 84 64 84 C71 84 76 88 76 98 C76 109 71 118 64 118 C57 118 52 109 52 98 Z"
          fill="#F5CCA8"
        />

        {/* Hair base */}
        <path
          d="M51 98 C50 86 56 80 64 80 C72 80 78 86 77 98 C75 91 71 88 64 88 C57 88 53 91 51 98 Z"
          fill="#262528"
        />

        {/* Animated Moving Hair Strands (subtle natural breeze movement) */}
        <g
          className="ua-hair-sway"
          style={{ animationDuration: hairSpeed }}
        >
          <path
            d="M52 91 C56 81 66 78 75 84 C70 84 66 87 63 89 C59 87 55 88 52 91 Z"
            fill="#262528"
          />
          <path
            d="M62 82 C68 77 76 79 80 84 C75 84 70 85 65 87 Z"
            fill="#38353A"
          />
          <path
            d="M70 83 C76 81 81 84 83 88 C78 87 74 87 70 89 Z"
            fill="#262528"
          />
        </g>

        {/* Subtle, natural eyes & brows */}
        {isGood || isModerate ? (
          <>
            <circle cx="59" cy="102" r="1.5" fill="#1F1F1F" />
            <circle cx="69" cy="102" r="1.5" fill="#1F1F1F" />
            <path
              d="M56 97.5 Q59 96.5 61.5 97.5"
              stroke="#262528"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M66.5 97.5 Q69 96.5 72 97.5"
              stroke="#262528"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M56.5 102 Q59 100.5 61.5 102"
              stroke="#1F1F1F"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M66.5 102 Q69 100.5 71.5 102"
              stroke="#1F1F1F"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M56 98 L61.5 97"
              stroke="#262528"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M72 98 L66.5 97"
              stroke="#262528"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Subtle nose dot/line */}
        <path
          d="M64 103.5 L63.5 106.5 L65 107"
          stroke="#D4A27D"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Natural subtle mouth or N95 mask */}
        {needsMask ? (
          <g>
            <path
              d="M52 105 L57 108 M76 105 L71 108"
              stroke="#FFFFFF"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M56 107 C60 105 68 105 72 107 L71 115 C67 117.5 61 117.5 57 115 Z"
              fill="#FFFFFF"
              stroke="#0B57D0"
              strokeOpacity="0.45"
              strokeWidth="1.1"
            />
          </g>
        ) : isGood ? (
          <path
            d="M60.5 110.5 Q64 113 67.5 110.5"
            stroke="#9E5E48"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        ) : isModerate ? (
          <line
            x1="61"
            y1="111"
            x2="67"
            y2="111"
            stroke="#9E5E48"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M61 112 Q64 110 67 112"
            stroke="#9E5E48"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        )}

        {/* Study Table (Clean eye-level desk) */}
        <rect
          x="16"
          y="148"
          width="102"
          height="7"
          rx="3"
          fill="#E8EAED"
          stroke="#C4C7C5"
          strokeWidth="1.1"
        />
        {/* Table legs */}
        <rect x="24" y="155" width="4.5" height="13" rx="1.5" fill="#C4C7C5" />
        <rect x="105" y="155" width="4.5" height="13" rx="1.5" fill="#C4C7C5" />

        {/* Open Study Book & Hands */}
        <path
          d="M46 148 L63.5 144.5 L64 148 Z"
          fill="#FFFFFF"
          stroke="#747775"
          strokeWidth="1"
        />
        <path
          d="M82 148 L64.5 144.5 L64 148 Z"
          fill="#FFFFFF"
          stroke="#747775"
          strokeWidth="1"
        />
        <circle cx="48" cy="147.5" r="3" fill="#F5CCA8" />
        <circle cx="80" cy="147.5" r="3" fill="#F5CCA8" />

        {/* Small Pen Cup */}
        <rect
          x="27"
          y="138"
          width="8"
          height="10"
          rx="2"
          fill="#D3E3FD"
          stroke="#0B57D0"
          strokeOpacity="0.38"
          strokeWidth="1"
        />
        <line
          x1="30"
          y1="133"
          x2="31"
          y2="138"
          stroke="#0B57D0"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Ground line */}
        <line
          x1="10"
          y1="168"
          x2="245"
          y2="168"
          stroke="#E3E3E3"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
