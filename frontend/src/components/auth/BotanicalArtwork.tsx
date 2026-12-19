import React from 'react';

/**
 * Original inline SVG misty botanical backdrop for authentication screens.
 * Soft blurred green leaf silhouettes under a pale misty gradient veil (< 4 KB).
 */
export const BotanicalMistyBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      data-testid="botanical-backdrop"
      className="tx-botanical-backdrop"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full tx-botanical-backdrop-svg"
      >
        <defs>
          <filter id="tx-leaf-mist-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="24" />
          </filter>
          <linearGradient id="tx-mist-leaf-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E6B4B" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0D3B28" stopOpacity="0.24" />
          </linearGradient>
          <linearGradient id="tx-mist-leaf-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2E8B63" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#134E36" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        <g filter="url(#tx-leaf-mist-blur)">
          <path
            d="M-60,160 C120,40 310,70 430,240 C280,310 110,290 -60,160 Z"
            fill="url(#tx-mist-leaf-a)"
          />
          <path
            d="M80,760 C210,560 440,520 620,660 C480,820 260,860 80,760 Z"
            fill="url(#tx-mist-leaf-b)"
          />
          <path
            d="M1020,-40 C1210,60 1390,220 1480,410 C1260,420 1070,290 1020,-40 Z"
            fill="url(#tx-mist-leaf-a)"
          />
          <path
            d="M940,880 C1060,640 1270,540 1500,610 C1420,830 1190,940 940,880 Z"
            fill="url(#tx-mist-leaf-b)"
          />
          <ellipse cx="720" cy="430" rx="340" ry="200" fill="#5FA886" fillOpacity="0.16" />
        </g>
      </svg>
      <div className="tx-botanical-mist-overlay" />
    </div>
  );
};

/**
 * Original layered paper-cut botanical illustration for the desktop auth card right panel.
 * Four overlapping dark-green leaf layers with soft inner/drop shadows and an organic wavy left edge.
 */
export const BotanicalPaperCutPanel: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      data-testid="botanical-papercut-panel"
      className="hidden sm:block sm:col-span-6 lg:col-span-6 relative overflow-hidden tx-botanical-art-panel"
    >
      {/* Wavy organic edge transitioning from left panel surface into the deep botanical illustration */}
      <svg
        viewBox="0 0 120 800"
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 h-full w-14 z-20 pointer-events-none"
      >
        <path
          d="M0,0 L46,0 C74,110 22,210 54,320 C84,425 26,535 60,650 C78,715 56,765 40,800 L0,800 Z"
          className="tx-botanical-wave-cut"
        />
      </svg>

      {/* 4-Layer Paper-Cut Leaf Composition */}
      <svg
        viewBox="0 0 560 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full relative z-10 block"
      >
        <defs>
          <linearGradient id="tx-pc-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#072318" />
            <stop offset="55%" stopColor="#0B3323" />
            <stop offset="100%" stopColor="#124732" />
          </linearGradient>
          <filter id="tx-pc-shadow-1" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="-8" dy="10" stdDeviation="14" floodColor="#02110B" floodOpacity="0.55" />
          </filter>
          <filter id="tx-pc-shadow-2" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="-6" dy="8" stdDeviation="11" floodColor="#03160E" floodOpacity="0.48" />
          </filter>
          <filter id="tx-pc-shadow-3" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="-4" dy="6" stdDeviation="8" floodColor="#041B12" floodOpacity="0.42" />
          </filter>
          <linearGradient id="tx-leaf-layer-1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0D3B28" />
            <stop offset="100%" stopColor="#08281B" />
          </linearGradient>
          <linearGradient id="tx-leaf-layer-2" x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#145138" />
            <stop offset="100%" stopColor="#0D3A27" />
          </linearGradient>
          <linearGradient id="tx-leaf-layer-3" x1="0%" y1="10%" x2="100%" y2="90%">
            <stop offset="0%" stopColor="#1C6949" />
            <stop offset="100%" stopColor="#114832" />
          </linearGradient>
          <linearGradient id="tx-leaf-layer-4" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#2A845D" />
            <stop offset="100%" stopColor="#175A3E" />
          </linearGradient>
        </defs>

        {/* Deep forest paper-cut base */}
        <rect x="0" y="0" width="560" height="720" fill="url(#tx-pc-bg)" />

        {/* Layer 1: Broad overarching canopy frond (back) */}
        <g filter="url(#tx-pc-shadow-1)">
          <path
            d="M210,-30 C350,40 490,150 580,310 L580,-30 Z"
            fill="url(#tx-leaf-layer-1)"
          />
          <path
            d="M110,740 C170,560 320,440 580,410 L580,740 Z"
            fill="url(#tx-leaf-layer-1)"
          />
        </g>

        {/* Layer 2: Sculpted monstera / botanical leaf silhouette */}
        <g filter="url(#tx-pc-shadow-2)">
          <path
            d="M170,120 C275,90 400,140 475,245 C420,250 385,270 365,295 C415,305 460,335 490,385 C395,435 280,415 215,335 C165,275 148,195 170,120 Z"
            fill="url(#tx-leaf-layer-2)"
          />
          <path
            d="M198,155 C265,220 335,290 420,350"
            stroke="#2D8B63"
            strokeOpacity="0.35"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
        </g>

        {/* Layer 3: Mid-foreground sweeping palm & curved leaf blades */}
        <g filter="url(#tx-pc-shadow-3)">
          <path
            d="M295,60 C395,120 480,225 535,360 C465,335 405,300 355,250 C315,210 290,140 295,60 Z"
            fill="url(#tx-leaf-layer-3)"
          />
          <path
            d="M145,515 C215,435 335,415 445,455 C395,545 295,610 185,610 C155,610 135,565 145,515 Z"
            fill="url(#tx-leaf-layer-3)"
          />
          <path
            d="M180,550 C260,515 340,490 410,470"
            stroke="#46A87D"
            strokeOpacity="0.35"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </g>

        {/* Layer 4: Crisp foreground accent leaves + subtle paper-cut rim */}
        <g filter="url(#tx-pc-shadow-3)">
          <path
            d="M365,285 C450,310 515,375 555,470 C480,475 410,445 365,390 C342,360 345,320 365,285 Z"
            fill="url(#tx-leaf-layer-4)"
          />
          <path
            d="M265,675 C325,585 430,545 550,570 C515,665 425,725 315,725 C285,725 255,705 265,675 Z"
            fill="url(#tx-leaf-layer-4)"
          />
          <circle cx="445" cy="140" r="3.5" fill="#A7F3D0" fillOpacity="0.45" />
          <circle cx="240" cy="410" r="2.5" fill="#A7F3D0" fillOpacity="0.35" />
        </g>
      </svg>
    </div>
  );
};
