"use client";

export function Logo({ size = 40, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Background - Primary Blue */}
      <rect width="40" height="40" rx="6" fill="#20277D" />

      {/* Geometric Production Symbol */}
      {/* Left circle - Gas input */}
      <circle cx="12" cy="12" r="4" fill="#FFFFFF" opacity="0.8" />

      {/* Center line - Production flow */}
      <path
        d="M16 12L24 12"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Right hexagon - Processing */}
      <g transform="translate(28, 12)">
        <path
          d="M0 -4L3.46 -2L3.46 2L0 4L-3.46 2L-3.46 -2Z"
          fill="#FFFFFF"
          opacity="0.8"
        />
      </g>

      {/* Bottom indicator - AC System */}
      <g transform="translate(20, 28)">
        {/* AC icon simplified */}
        <rect x="-6" y="-2" width="12" height="4" rx="1" fill="#6695FF" opacity="0.9" />
        <path
          d="M-4 2L-4 3.5M0 2L0 3.5M4 2L4 3.5"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
