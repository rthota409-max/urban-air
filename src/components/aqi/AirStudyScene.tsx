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

  const leafDark = isGood
    ? '#7FB69A'
    : isModerate
      ? '#98B680'
      : isSensitive
        ? '#C7AE6E'
        : '#A6887B';

  const leafMid = isGood
    ? '#A3D0B7'
    : isModerate
      ? '#BBD49B'
      : isSensitive
        ? '#DEC688'
        : '#BFA397';

  const leafLight = isGood
    ? '#C8E6D5'
    : isModerate
      ? '#DCE8C4'
      : isSensitive
        ? '#EFE0B4'
        : '#D8C3BA';

  const ink = '#3D454D';
  const hairSpeed = numericAqi > 150 ? '4.2s' : '2.7s';

  return (
    <div
      className="relative flex items-center justify-center sm:justify-end"
      role="img"
      aria-label="Eye-level illustration of a boy studying at a desk beside a tall tree reacting to current air quality"
    >
      <svg
        viewBox="0 0 320 205"
        className="h-[168px] w-[262px] sm:h-[186px] sm:w-[290px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground line & subtle grass */}
        <path
          d="M14 186 Q120 182 220 185 Q275 187 308 185 L308 196 L14 196 Z"
          fill={leafLight}
          fillOpacity="0.45"
        />
        <line
          x1="14"
          y1="186"
          x2="308"
          y2="186"
          stroke={ink}
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Delicate wind curls */}
        <path
          d="M116 44 Q140 36 160 46 Q172 52 180 44"
          stroke={leafDark}
          strokeOpacity="0.5"
          strokeWidth="1.3"
          strokeLinecap="round"
          className="ua-streamline"
        />

        {/* Tall Tree beside the study table (much taller than the boy) */}
        <g className="ua-branch-sway">
          {/* Tapered Trunk */}
          <path
            d="M222 186 C230 176 232 154 233 128 C234 105 232 88 228 72 L238 72 C242 88 244 108 244 132 C245 158 248 176 258 186 Z"
            fill="#8F796A"
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Branches */}
          <path
            d="M234 108 C220 94 206 88 192 84 M240 96 C254 82 268 74 282 72 M235 80 C230 66 226 56 224 48"
            stroke="#8F796A"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M234 108 C220 94 206 88 192 84 M240 96 C254 82 268 74 282 72"
            stroke={ink}
            strokeOpacity="0.6"
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Canopy Back Layer */}
          <g className="ua-leaf-sway-b">
            <circle
              cx="192"
              cy="68"
              r="24"
              fill={leafDark}
              stroke={ink}
              strokeOpacity="0.3"
              strokeWidth="1.1"
            />
            <circle
              cx="226"
              cy="44"
              r="29"
              fill={leafDark}
              stroke={ink}
              strokeOpacity="0.3"
              strokeWidth="1.1"
            />
            <circle
              cx="264"
              cy="48"
              r="27"
              fill={leafDark}
              stroke={ink}
              strokeOpacity="0.3"
              strokeWidth="1.1"
            />
            <circle
              cx="286"
              cy="70"
              r="21"
              fill={leafDark}
              stroke={ink}
              strokeOpacity="0.3"
              strokeWidth="1.1"
            />
          </g>

          {/* Canopy Mid & Highlight Layers */}
          <g className="ua-leaf-sway-a">
            <circle cx="204" cy="60" r="21" fill={leafMid} />
            <circle cx="242" cy="36" r="25" fill={leafMid} />
            <circle cx="272" cy="58" r="22" fill={leafMid} />
            <circle
              cx="224"
              cy="56"
              r="19"
              fill={leafLight}
              fillOpacity="0.92"
            />
            <circle
              cx="256"
              cy="46"
              r="19"
              fill={leafLight}
              fillOpacity="0.92"
            />
            <circle
              cx="280"
              cy="66"
              r="14"
              fill={leafLight}
              fillOpacity="0.88"
            />
          </g>

          {/* Drifting leaves */}
          <ellipse
            cx="166"
            cy="56"
            rx="4"
            ry="2.1"
            transform="rotate(-22 166 56)"
            fill={leafDark}
            className="ua-mote"
          />
        </g>

        {/* Boy sitting at straight-on eye-level study table (smaller than tree) */}
        {/* Chair backrest behind shoulders */}
        <rect
          x="52"
          y="114"
          width="52"
          height="36"
          rx="9"
          fill="#D4B290"
          stroke={ink}
          strokeWidth="1.3"
        />

        {/* Chair seat & legs visible under the desk */}
        <rect
          x="56"
          y="157"
          width="44"
          height="5"
          rx="2"
          fill="#C29F7D"
          stroke={ink}
          strokeWidth="1.1"
        />
        <rect
          x="60"
          y="162"
          width="4.5"
          height="24"
          rx="1.5"
          fill="#B08D6B"
          stroke={ink}
          strokeWidth="1.1"
        />
        <rect
          x="91.5"
          y="162"
          width="4.5"
          height="24"
          rx="1.5"
          fill="#B08D6B"
          stroke={ink}
          strokeWidth="1.1"
        />

        {/* Boy's Seated Legs & Sneakers under the desk */}
        <rect
          x="64"
          y="156"
          width="11"
          height="25"
          rx="4"
          fill="#5C6F82"
          stroke={ink}
          strokeWidth="1.2"
        />
        <rect
          x="81"
          y="156"
          width="11"
          height="25"
          rx="4"
          fill="#5C6F82"
          stroke={ink}
          strokeWidth="1.2"
        />
        {/* Sneakers resting on ground */}
        <path
          d="M62 181 C62 178 65 177 70 177 C74 177 76 179 76 183 L76 186 L62 186 Z"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M80 183 C80 179 82 177 86 177 C91 177 94 178 94 181 L94 186 L80 186 Z"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <line
          x1="62.5"
          y1="184.5"
          x2="75.5"
          y2="184.5"
          stroke="#0B57D0"
          strokeWidth="1.4"
        />
        <line
          x1="80.5"
          y1="184.5"
          x2="93.5"
          y2="184.5"
          stroke="#0B57D0"
          strokeWidth="1.4"
        />

        {/* Cozy Hoodie Torso (straight-on front view) */}
        <path
          d="M46 150 C46 130 58 122 78 122 C98 122 110 130 110 150 Z"
          fill="#B9CDE0"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Hoodie Collar & Drawstrings */}
        <path
          d="M66 123 Q78 131 90 123"
          stroke={ink}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <line
          x1="73"
          y1="128"
          x2="73"
          y2="138"
          stroke={ink}
          strokeOpacity="0.55"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <line
          x1="83"
          y1="128"
          x2="83"
          y2="138"
          stroke={ink}
          strokeOpacity="0.55"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Short Neck */}
        <rect x="73" y="114" width="10" height="10" rx="4" fill="#F2C8B0" />

        {/* Ears (symmetrical eye-level) */}
        <circle
          cx="60"
          cy="100"
          r="3.4"
          fill="#F2C8B0"
          stroke={ink}
          strokeWidth="1.1"
        />
        <circle
          cx="96"
          cy="100"
          r="3.4"
          fill="#F2C8B0"
          stroke={ink}
          strokeWidth="1.1"
        />

        {/* Head (Clean symmetrical eye-level oval) */}
        <rect
          x="61"
          y="80"
          width="34"
          height="37"
          rx="16"
          fill="#FAD8C0"
          stroke={ink}
          strokeWidth="1.3"
        />

        {/* Soft Cheek Blush */}
        <ellipse
          cx="68"
          cy="104"
          rx="3"
          ry="1.6"
          fill="#F09E8C"
          fillOpacity="0.38"
        />
        <ellipse
          cx="88"
          cy="104"
          rx="3"
          ry="1.6"
          fill="#F09E8C"
          fillOpacity="0.38"
        />

        {/* Clean Symmetrical Fluffy Hair (moves gently in the wind) */}
        <g className="ua-hair-sway" style={{ animationDuration: hairSpeed }}>
          <path
            d="M59 95 C58 79 66 72 78 72 C90 72 98 79 97 95 C95 88 91 84 85 85 C81 88 76 89 72 86 C66 85 61 88 59 95 Z"
            fill="#4F5861"
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Soft breeze-blown hair strands */}
          <path
            d="M67 75 C72 69 80 69 85 73 C89 70 94 72 96 76"
            stroke={ink}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* Clean Expressive Eyes with White Catchlights */}
        {isGood || isModerate ? (
          <>
            <ellipse cx="71" cy="99" rx="2.1" ry="2.7" fill={ink} />
            <ellipse cx="85" cy="99" rx="2.1" ry="2.7" fill={ink} />
            <circle cx="71.7" cy="98" r="0.8" fill="#FFFFFF" />
            <circle cx="85.7" cy="98" r="0.8" fill="#FFFFFF" />
            <path
              d="M68 94 Q71 92.8 74 94"
              stroke={ink}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M82 94 Q85 92.8 88 94"
              stroke={ink}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M68 99 Q71 97.5 74 99"
              stroke={ink}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M82 99 Q85 97.5 88 99"
              stroke={ink}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M68 94.5 L74 93.5"
              stroke={ink}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M88 94.5 L82 93.5"
              stroke={ink}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Mouth or Protective Mask */}
        {needsMask ? (
          <g>
            <path
              d="M61 102 L67 105 M95 102 L89 105"
              stroke="#FFFFFF"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M66 104 C72 102 84 102 90 104 L88.5 113.5 C83 116 73 116 67.5 113.5 Z"
              fill="#FFFFFF"
              stroke="#0B57D0"
              strokeWidth="1.1"
            />
          </g>
        ) : isGood ? (
          <path
            d="M74 107.5 Q78 110 82 107.5"
            stroke="#9E6250"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        ) : isModerate ? (
          <line
            x1="74.5"
            y1="108"
            x2="81.5"
            y2="108"
            stroke="#9E6250"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M74.5 109 Q78 107 81.5 109"
            stroke="#9E6250"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        )}

        {/* Straight-on Eye-Level Study Desk */}
        <rect
          x="22"
          y="150"
          width="116"
          height="9"
          rx="3"
          fill="#EBD2B7"
          stroke={ink}
          strokeWidth="1.3"
        />
        {/* Desk Legs */}
        <rect
          x="30"
          y="159"
          width="6.5"
          height="27"
          rx="1.5"
          fill="#D4B290"
          stroke={ink}
          strokeWidth="1.2"
        />
        <rect
          x="123.5"
          y="159"
          width="6.5"
          height="27"
          rx="1.5"
          fill="#D4B290"
          stroke={ink}
          strokeWidth="1.2"
        />

        {/* Desk Lamp (Left side) */}
        <line
          x1="36"
          y1="150"
          x2="36"
          y2="132"
          stroke={ink}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="36"
          y1="132"
          x2="46"
          y2="126"
          stroke={ink}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M43 123 L52 128 L47 134 L40 129 Z"
          fill="#E5C9A8"
          stroke={ink}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />

        {/* Tiny Potted Plant */}
        <path
          d="M113 142 L123 142 L121.5 150 L114.5 150 Z"
          fill="#C98D74"
          stroke={ink}
          strokeWidth="1.1"
        />
        <circle
          cx="118"
          cy="138.5"
          r="4"
          fill={leafDark}
          stroke={ink}
          strokeWidth="1"
        />

        {/* Open Study Book & Hands */}
        <path
          d="M62 150 L77.5 145 L78 150 Z"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M94 150 L78.5 145 L78 150 Z"
          fill="#FFFFFF"
          stroke={ink}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle
          cx="62"
          cy="149"
          r="3.4"
          fill="#FAD8C0"
          stroke={ink}
          strokeWidth="1.1"
        />
        <circle
          cx="94"
          cy="149"
          r="3.4"
          fill="#FAD8C0"
          stroke={ink}
          strokeWidth="1.1"
        />
      </svg>
    </div>
  );
}
