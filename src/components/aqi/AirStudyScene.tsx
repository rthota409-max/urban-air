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

  // Soft watercolor-style foliage palette reacting to AQI
  const leafDark = isGood
    ? '#87B89E'
    : isModerate
      ? '#9DB984'
      : isSensitive
        ? '#C7AE6E'
        : '#A6887B';

  const leafMid = isGood
    ? '#A8D1BA'
    : isModerate
      ? '#BDD49E'
      : isSensitive
        ? '#DEC688'
        : '#BFA397';

  const leafLight = isGood
    ? '#C9E5D5'
    : isModerate
      ? '#DCE8C4'
      : isSensitive
        ? '#EFE0B4'
        : '#D8C3BA';

  const ink = '#3E464E';
  const hairSpeed = numericAqi > 150 ? '4.2s' : '2.7s';

  return (
    <div
      className="relative flex items-center justify-center sm:justify-end"
      aria-label="Watercolor-style illustration of a boy studying at a wooden desk beside a tall tree reacting to current air quality"
    >
      <svg
        viewBox="0 0 320 205"
        className="h-[168px] w-[262px] sm:h-[186px] sm:w-[290px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle grassy ground patch */}
        <path
          d="M16 186 Q105 180 185 184 Q255 188 308 184 L308 196 L16 196 Z"
          fill={leafLight}
          fillOpacity="0.45"
        />
        <path
          d="M22 186 Q115 181 205 185 Q265 188 304 185"
          stroke={ink}
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Delicate wind swirl lines */}
        <path
          d="M108 42 Q132 34 152 44 Q165 50 174 42"
          stroke={leafDark}
          strokeOpacity="0.55"
          strokeWidth="1.3"
          strokeLinecap="round"
          className="ua-streamline"
        />
        <path
          d="M74 66 Q98 58 124 66"
          stroke={leafDark}
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
          className="ua-streamline"
        />

        {/* Tall Curved Tree beside the boy (much taller than the boy) */}
        <g className="ua-branch-sway">
          {/* Textured Trunk & Roots */}
          <path
            d="M222 185 C235 179 240 162 242 138 C244 114 238 92 224 72 L231 68 C246 88 254 112 254 142 C254 166 262 179 278 185 Z"
            fill="#937D6E"
            stroke={ink}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Bark grain lines */}
          <path
            d="M245 166 Q247 146 246 128 M249 154 Q251 140 250 124"
            stroke={ink}
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeLinecap="round"
          />
          {/* Spreading Branches */}
          <path
            d="M242 104 C228 92 212 86 196 82 M246 92 C258 80 272 72 288 70 M234 78 C222 64 214 54 208 46"
            stroke="#937D6E"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M242 104 C228 92 212 86 196 82 M246 92 C258 80 272 72 288 70"
            stroke={ink}
            strokeOpacity="0.7"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Canopy Back Layer */}
          <g className="ua-leaf-sway-b">
            <circle cx="186" cy="64" r="24" fill={leafDark} stroke={ink} strokeOpacity="0.35" strokeWidth="1.1" />
            <circle cx="220" cy="46" r="28" fill={leafDark} stroke={ink} strokeOpacity="0.35" strokeWidth="1.1" />
            <circle cx="262" cy="44" r="29" fill={leafDark} stroke={ink} strokeOpacity="0.35" strokeWidth="1.1" />
            <circle cx="292" cy="64" r="23" fill={leafDark} stroke={ink} strokeOpacity="0.35" strokeWidth="1.1" />
          </g>

          {/* Canopy Mid & Highlight Layers */}
          <g className="ua-leaf-sway-a">
            <circle cx="198" cy="56" r="22" fill={leafMid} />
            <circle cx="238" cy="36" r="25" fill={leafMid} />
            <circle cx="274" cy="54" r="23" fill={leafMid} />
            <circle cx="222" cy="54" r="19" fill={leafLight} fillOpacity="0.9" />
            <circle cx="256" cy="44" r="20" fill={leafLight} fillOpacity="0.9" />
            <circle cx="284" cy="62" r="15" fill={leafLight} fillOpacity="0.85" />
          </g>

          {/* Drifting leaves */}
          <ellipse
            cx="158"
            cy="52"
            rx="4.2"
            ry="2.2"
            transform="rotate(-24 158 52)"
            fill={leafDark}
            className="ua-mote"
          />
          <ellipse
            cx="206"
            cy="104"
            rx="3.6"
            ry="1.9"
            transform="rotate(18 206 104)"
            fill={leafMid}
            style={{ animationDelay: '1.8s' }}
            className="ua-mote"
          />
        </g>

        {/* Wooden Study Table (3/4 eye-level view) */}
        {/* Table Legs */}
        <rect x="44" y="152" width="7" height="33" rx="1.5" fill="#D5B392" stroke={ink} strokeWidth="1.2" />
        <rect x="132" y="154" width="7" height="31" rx="1.5" fill="#D5B392" stroke={ink} strokeWidth="1.2" />
        <rect x="150" y="146" width="6" height="34" rx="1.5" fill="#C29F7D" stroke={ink} strokeWidth="1.2" />

        {/* Table Top Surface (3/4 trapezoid) */}
        <path
          d="M36 146 L72 126 L168 128 L142 148 Z"
          fill="#F1D8BE"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Table Front Edge */}
        <path
          d="M36 146 L142 148 L142 155 L36 153 Z"
          fill="#DEC0A2"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />

        {/* Desk Lamp */}
        <path d="M84 128 L92 128" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M88 128 L83 110 L96 102"
          stroke={ink}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M93 99 L104 103 L100 111 L90 106 Z"
          fill="#E5C9A8"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Tiny Potted Plant on Desk */}
        <path d="M52 138 L61 138 L59.5 145 L53.5 145 Z" fill="#C98D74" stroke={ink} strokeWidth="1.1" />
        <circle cx="56.5" cy="134.5" r="4" fill={leafDark} stroke={ink} strokeWidth="1" />
        <circle cx="53.5" cy="136" r="2.6" fill={leafMid} />
        <circle cx="59.5" cy="136" r="2.6" fill={leafMid} />

        {/* Small Mug on Desk */}
        <rect x="70" y="129" width="8" height="8" rx="1.5" fill="#DCE5EC" stroke={ink} strokeWidth="1.1" />

        {/* Open Notebook on Desk */}
        <path
          d="M82 142 L106 135 L126 140 L102 147 Z"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <line x1="94" y1="138.5" x2="114" y2="143.5" stroke={ink} strokeOpacity="0.45" strokeWidth="1" />

        {/* Boy Seated on Wooden Chair (3/4 eye-level peaceful pose) */}
        {/* Chair Backrest & Seat */}
        <path
          d="M150 114 L165 112 L160 156 L146 156 Z"
          fill="#D4B290"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <rect x="148" y="156" width="5" height="28" rx="1.5" fill="#C29F7D" stroke={ink} strokeWidth="1.2" />

        {/* Boy Hoodie Torso */}
        <path
          d="M116 138 C116 118 128 110 142 112 C152 114 156 128 152 146 L124 146 Z"
          fill="#B9CDE0"
          stroke={ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Hoodie Collar / Hood Fold */}
        <path
          d="M132 111 C140 107 152 110 154 119 C148 122 140 120 135 116 Z"
          fill="#A4BBD2"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Writing Arm & Hand holding pen */}
        <path
          d="M136 122 C130 130 122 138 112 141"
          stroke="#B9CDE0"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M138 121 C132 130 122 138 112 141"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="110" cy="141" r="3.4" fill="#F6D7C3" stroke={ink} strokeWidth="1.1" />
        {/* Pen */}
        <line x1="111" y1="136" x2="105" y2="143" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />

        {/* Neck */}
        <rect x="128" y="106" width="8" height="9" rx="3" fill="#EFC6AE" />

        {/* Boy Head (3/4 eye-level looking peacefully toward notebook) */}
        <path
          d="M113 96 C113 85 120 80 129 80 C138 80 144 86 143 97 C142 106 135 112 126 112 C118 112 113 105 113 96 Z"
          fill="#F6D7C3"
          stroke={ink}
          strokeWidth="1.3"
        />
        {/* Ear */}
        <circle cx="139" cy="98" r="3.2" fill="#F2C8B0" stroke={ink} strokeWidth="1.1" />

        {/* Soft Cheek Tint */}
        <ellipse cx="119" cy="102" rx="3" ry="1.8" fill="#E89D8B" fillOpacity="0.4" />

        {/* Fluffy Tousled Dark-Slate Hair (moves gently in the wind) */}
        <g className="ua-hair-sway" style={{ animationDuration: hairSpeed }}>
          <path
            d="M111 94 C109 82 116 74 128 74 C140 74 148 82 145 95 C142 92 140 89 136 89 C133 93 128 94 124 91 C120 94 115 95 111 94 Z"
            fill="#5C646D"
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Wind-tousled top hair tufts */}
          <path
            d="M117 77 C121 71 128 70 133 74 C138 71 144 74 146 79"
            stroke={ink}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* Peaceful Eyes & Expression (AQI-reactive) */}
        {isGood || isModerate ? (
          <>
            {/* Calm downward-looking eyes */}
            <path d="M117 97 Q119.5 99 122 97" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M127 97 Q129.5 99 132 97" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M116 93 Q119 92 122 93" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
            <path d="M127 93 Q130 92 133 93" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M117 97 L122 96" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M127 96 L132 97" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}

        {/* Nose */}
        <path d="M121 100 L120 102.5 L122 103" stroke="#C9997F" strokeWidth="1.1" strokeLinecap="round" />

        {/* Mouth or N95 Mask */}
        {needsMask ? (
          <g>
            <path d="M114 102 L117 104 M137 100 L132 104" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
            <path
              d="M116 103 C121 101 128 101 132 104 L130 111 C125 113 119 112 115 109 Z"
              fill="#FFFFFF"
              stroke="#0B57D0"
              strokeWidth="1.1"
            />
          </g>
        ) : isGood ? (
          <path d="M120 106.5 Q123 108 126 106.5" stroke="#9B6754" strokeWidth="1.2" strokeLinecap="round" />
        ) : (
          <line x1="120.5" y1="107" x2="125.5" y2="107" stroke="#9B6754" strokeWidth="1.2" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}
