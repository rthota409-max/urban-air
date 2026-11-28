import type { AqiStandard } from '../../types/aqi';

export interface AirFlowTheme {
  stroke: string;
  wavePrimary: string;
  waveSecondary: string;
  wash: string;
  borderTint: string;
  durationSec: number;
  isHeavyHaze: boolean;
}

export function getAirFlowTheme(
  aqi: number | '-',
  standard: AqiStandard
): AirFlowTheme {
  const numeric = typeof aqi === 'number' && !Number.isNaN(aqi) ? aqi : 40;

  if (standard === 'india_naqi') {
    if (numeric <= 50) {
      return {
        stroke: '#188038',
        wavePrimary: '#34A853',
        waveSecondary: '#81C995',
        wash: '#F2FBF5',
        borderTint: 'rgba(24, 128, 56, 0.22)',
        durationSec: 12,
        isHeavyHaze: false,
      };
    }
    if (numeric <= 100) {
      return {
        stroke: '#C57B00',
        wavePrimary: '#FBBC04',
        waveSecondary: '#FDE293',
        wash: '#FFFBF0',
        borderTint: 'rgba(197, 123, 0, 0.24)',
        durationSec: 14,
        isHeavyHaze: false,
      };
    }
    if (numeric <= 200) {
      return {
        stroke: '#D56E0C',
        wavePrimary: '#FA903E',
        waveSecondary: '#FDC69C',
        wash: '#FFF6EE',
        borderTint: 'rgba(213, 110, 12, 0.24)',
        durationSec: 16,
        isHeavyHaze: false,
      };
    }
    if (numeric <= 300) {
      return {
        stroke: '#D93025',
        wavePrimary: '#EE675C',
        waveSecondary: '#F6AEA9',
        wash: '#FEF3F2',
        borderTint: 'rgba(217, 48, 37, 0.24)',
        durationSec: 18,
        isHeavyHaze: true,
      };
    }
    if (numeric <= 400) {
      return {
        stroke: '#7B1FA2',
        wavePrimary: '#A142F4',
        waveSecondary: '#D7AEFB',
        wash: '#F9F2FE',
        borderTint: 'rgba(123, 31, 162, 0.24)',
        durationSec: 22,
        isHeavyHaze: true,
      };
    }
    return {
      stroke: '#8C1D18',
      wavePrimary: '#B3261E',
      waveSecondary: '#E69B96',
      wash: '#FDF0EF',
      borderTint: 'rgba(140, 29, 24, 0.28)',
      durationSec: 26,
      isHeavyHaze: true,
    };
  }

  // US EPA AQI
  if (numeric <= 50) {
    return {
      stroke: '#188038',
      wavePrimary: '#34A853',
      waveSecondary: '#81C995',
      wash: '#F2FBF5',
      borderTint: 'rgba(24, 128, 56, 0.22)',
      durationSec: 12,
      isHeavyHaze: false,
    };
  }
  if (numeric <= 100) {
    return {
      stroke: '#C57B00',
      wavePrimary: '#FBBC04',
      waveSecondary: '#FDE293',
      wash: '#FFFBF0',
      borderTint: 'rgba(197, 123, 0, 0.24)',
      durationSec: 14,
      isHeavyHaze: false,
    };
  }
  if (numeric <= 150) {
    return {
      stroke: '#D56E0C',
      wavePrimary: '#FA903E',
      waveSecondary: '#FDC69C',
      wash: '#FFF6EE',
      borderTint: 'rgba(213, 110, 12, 0.24)',
      durationSec: 16,
      isHeavyHaze: false,
    };
  }
  if (numeric <= 200) {
    return {
      stroke: '#D93025',
      wavePrimary: '#EE675C',
      waveSecondary: '#F6AEA9',
      wash: '#FEF3F2',
      borderTint: 'rgba(217, 48, 37, 0.24)',
      durationSec: 18,
      isHeavyHaze: true,
    };
  }
  if (numeric <= 300) {
    return {
      stroke: '#7B1FA2',
      wavePrimary: '#A142F4',
      waveSecondary: '#D7AEFB',
      wash: '#F9F2FE',
      borderTint: 'rgba(123, 31, 162, 0.24)',
      durationSec: 22,
      isHeavyHaze: true,
    };
  }
  return {
    stroke: '#8C1D18',
    wavePrimary: '#B3261E',
    waveSecondary: '#E69B96',
    wash: '#FDF0EF',
    borderTint: 'rgba(140, 29, 24, 0.28)',
    durationSec: 26,
    isHeavyHaze: true,
  };
}

interface AirFlowBackdropProps {
  aqi: number | '-';
  standard: AqiStandard;
  isDark?: boolean;
}

const BREEZE_MOTES = [
  { cx: 140, cy: 88, r: 2.2, delay: '0s' },
  { cx: 310, cy: 145, r: 2.8, delay: '2.1s' },
  { cx: 480, cy: 112, r: 2.0, delay: '4.2s' },
  { cx: 640, cy: 170, r: 2.5, delay: '1.4s' },
  { cx: 790, cy: 96, r: 2.1, delay: '3.6s' },
  { cx: 240, cy: 208, r: 2.4, delay: '5.1s' },
] as const;

const HAZE_SPECKS = [
  { cx: 110, cy: 76, r: 4.5, delay: '0s' },
  { cx: 260, cy: 132, r: 5.2, delay: '1.8s' },
  { cx: 410, cy: 94, r: 4.0, delay: '3.4s' },
  { cx: 560, cy: 168, r: 5.5, delay: '0.9s' },
  { cx: 710, cy: 120, r: 4.8, delay: '2.7s' },
  { cx: 830, cy: 190, r: 4.2, delay: '4.5s' },
  { cx: 190, cy: 215, r: 5.0, delay: '5.3s' },
  { cx: 620, cy: 225, r: 4.6, delay: '6.1s' },
] as const;

export function AirFlowBackdrop({
  aqi,
  standard,
  isDark = false,
}: AirFlowBackdropProps) {
  const theme = getAirFlowTheme(aqi, standard);
  const particles = theme.isHeavyHaze ? HAZE_SPECKS : BREEZE_MOTES;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden transition-colors duration-700"
      style={{
        background: isDark
          ? `linear-gradient(135deg, #1E1F20 18%, rgba(40, 42, 44, 0.95) 100%)`
          : `linear-gradient(135deg, #FFFFFF 12%, ${theme.wash} 100%)`,
        ['--wave-duration' as string]: `${theme.durationSec}s`,
      }}
    >
      {/* Subtle fog veil for Unhealthy+ air */}
      {theme.isHeavyHaze && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{ backgroundColor: theme.wash, opacity: 0.45 }}
        />
      )}

      <svg
        viewBox="0 0 960 320"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        {/* Layered Diagonal Wave 1 (upper-left -> middle -> right lift) */}
        <g className="ua-wave-a">
          <path
            d="M-60,55 C160,15 320,175 540,155 C740,136 840,58 1020,86 L1020,340 L-60,340 Z"
            fill={theme.waveSecondary}
            fillOpacity={theme.isHeavyHaze ? 0.22 : 0.16}
            className="transition-colors duration-700"
          />
        </g>

        {/* Layered Diagonal Wave 2 */}
        <g className="ua-wave-b">
          <path
            d="M-60,120 C190,78 360,228 590,196 C780,170 870,98 1020,124 L1020,340 L-60,340 Z"
            fill={theme.wavePrimary}
            fillOpacity={theme.isHeavyHaze ? 0.16 : 0.11}
            className="transition-colors duration-700"
          />
        </g>

        {/* Layered Diagonal Wave 3 (soft lower crest) */}
        <g className="ua-wave-a">
          <path
            d="M-60,195 C210,165 400,270 640,235 C810,210 895,152 1020,175 L1020,340 L-60,340 Z"
            fill={theme.waveSecondary}
            fillOpacity={theme.isHeavyHaze ? 0.2 : 0.13}
            className="transition-colors duration-700"
          />
        </g>

        {/* Delicate Wind Streamlines (kept clear of top-left AQI number contrast) */}
        <path
          d="M-20,92 C190,62 365,186 585,164 C755,147 860,82 990,104"
          fill="none"
          stroke={theme.stroke}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeOpacity="0.22"
          className="ua-streamline transition-colors duration-700"
        />
        <path
          d="M40,168 C250,140 420,234 655,202 C805,182 890,132 1000,148"
          fill="none"
          stroke={theme.stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.2"
          style={{ animationDelay: `${-(theme.durationSec * 0.45)}s` }}
          className="ua-streamline transition-colors duration-700"
        />
        <path
          d="M220,48 C390,34 520,118 710,98 C830,86 910,48 995,62"
          fill="none"
          stroke={theme.stroke}
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeOpacity="0.18"
          style={{ animationDelay: `${-(theme.durationSec * 0.72)}s` }}
          className="ua-streamline transition-colors duration-700"
        />

        {/* Subtle Air Particles */}
        {particles.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.cx}
            cy={pt.cy}
            r={pt.r}
            fill={theme.stroke}
            fillOpacity={theme.isHeavyHaze ? 0.14 : 0.22}
            style={{ animationDelay: pt.delay }}
            className="ua-mote"
          />
        ))}
      </svg>
    </div>
  );
}
