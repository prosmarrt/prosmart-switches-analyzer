import React from 'react';

interface ProSmartLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
  showText?: boolean;
}

export const ProSmartLogo: React.FC<ProSmartLogoProps> = ({
  size = 'md',
  className = '',
  showText = true,
}) => {
  // Determine pixel diameter
  let px = 40;
  if (typeof size === 'number') {
    px = size;
  } else {
    switch (size) {
      case 'xs':
        px = 24;
        break;
      case 'sm':
        px = 32;
        break;
      case 'md':
        px = 44;
        break;
      case 'lg':
        px = 64;
        break;
      case 'xl':
        px = 96;
        break;
    }
  }

  return (
    <div className={`relative inline-flex items-center select-none ${className}`} style={{ width: px, height: px }}>
      <svg
        viewBox="0 0 200 200"
        width={px}
        height={px}
        className="w-full h-full drop-shadow-md"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="psNavyBg" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#133659" />
            <stop offset="70%" stopColor="#0d2740" />
            <stop offset="100%" stopColor="#081a2c" />
          </radialGradient>
          <linearGradient id="psCyanGlow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#00d2ff" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <filter id="psGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Circular Navy Blue Base */}
        <circle cx="100" cy="100" r="96" fill="url(#psNavyBg)" stroke="#1e3a5f" strokeWidth="2.5" />

        {/* Subtle Inner Accent Ring */}
        <circle cx="100" cy="100" r="92" stroke="#00d2ff" strokeOpacity="0.15" strokeWidth="1" />

        {/* Circuit Smart Home Icon Outline */}
        <g stroke="url(#psCyanGlow)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Main Roof Pitch */}
          {/* Left Roof Slant with parallel accent line */}
          <line x1="50" y1="62" x2="80" y2="35" strokeWidth="2.2" strokeOpacity="0.75" />
          <path d="M 40 76 L 100 24 L 152 69" />

          {/* Left Eave Node */}
          <circle cx="39" cy="76" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.6" />

          {/* Right Eave Node */}
          <circle cx="154" cy="74" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.6" />

          {/* Wi-Fi / RF Wave Arcs at Top Right */}
          <path
            d="M 136 44 A 8 8 0 0 1 148 44"
            fill="none"
            stroke="url(#psCyanGlow)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M 133 39 A 14 14 0 0 1 153 39"
            fill="none"
            stroke="url(#psCyanGlow)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="142" cy="48" r="1.5" fill="#38bdf8" />

          {/* Outer Left Wall Circuit */}
          <path d="M 40 76 L 50 76 L 50 134" />
          <circle cx="50" cy="76" r="3.2" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="50" cy="100" r="3.6" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="50" cy="112" r="3.2" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="50" cy="134" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />

          {/* Inner Left Trace (Circuit connecting down and across) */}
          <path d="M 59 76 L 59 116 L 115 116" />
          <circle cx="59" cy="76" r="3.2" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="116" cy="116" r="2.5" fill="#00d2ff" />

          {/* Center-Left Circuit Branch 1 */}
          <path d="M 98 52 L 123 74 L 123 134" />
          <circle cx="98" cy="52" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="123" cy="74" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />

          {/* Center-Left Circuit Branch 2 */}
          <path d="M 90 62 L 135 101 L 135 134" />
          <circle cx="90" cy="62" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
          <circle cx="135" cy="101" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />

          {/* Right Outer Wall Circuit */}
          <path d="M 146 76 L 146 134" />
          <circle cx="146" cy="134" r="3.8" fill="#0d2740" stroke="url(#psCyanGlow)" strokeWidth="2.4" />
        </g>

        {/* PROSMART Typography */}
        <text
          x="100"
          y="156"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="17.5"
          fontWeight="800"
          letterSpacing="1.2"
          fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        >
          PROSMART
        </text>

        {/* Tagline: Smart Living, Simplified */}
        <text
          x="100"
          y="170"
          textAnchor="middle"
          fill="#38bdf8"
          fontSize="7.5"
          fontWeight="500"
          letterSpacing="0.4"
          fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        >
          Smart Living, Simplified
        </text>
      </svg>
    </div>
  );
};
