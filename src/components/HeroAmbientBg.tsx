'use client';

import React from 'react';

export default function HeroAmbientBg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#020617] via-[#0F172A] to-[#020617]"
    >
      {/* Primary soft breathing emerald glow (top-right) */}
      <div
        className="animate-hero-breath-primary absolute -right-24 -top-28 h-[460px] w-[460px] rounded-full sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.13) 0%, rgba(16, 185, 129, 0.04) 42%, transparent 72%)',
        }}
      />

      {/* Secondary soft breathing emerald glow (bottom-left) */}
      <div
        className="animate-hero-breath-secondary absolute -bottom-36 -left-24 h-[420px] w-[420px] rounded-full sm:h-[520px] sm:w-[520px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.09) 0%, rgba(16, 185, 129, 0.03) 45%, transparent 72%)',
        }}
      />

      {/* Minimalist geometric micro-grid with radial edge mask */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          maskImage:
            'radial-gradient(ellipse 78% 68% at 50% 45%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 78% 68% at 50% 45%, black 20%, transparent 100%)',
        }}
      />

      {/* Minimalist SVG curve: rising credit installment stabilizing smoothly downward */}
      <svg
        viewBox="0 0 1440 560"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="heroCurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.06" />
            <stop offset="32%" stopColor="#10B981" stopOpacity="0.24" />
            <stop offset="68%" stopColor="#34D399" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="heroCurveEcho" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.02" />
            <stop offset="50%" stopColor="#10B981" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle secondary horizon echo */}
        <path
          d="M -40 430 C 220 420, 340 275, 560 275 C 780 275, 960 405, 1480 438"
          stroke="url(#heroCurveEcho)"
          strokeWidth="1"
        />

        {/* Main installment curve */}
        <path
          d="M -40 405 C 210 395, 330 235, 550 235 C 770 235, 955 378, 1480 412"
          stroke="url(#heroCurveStroke)"
          strokeWidth="1.5"
        />

        {/* Single gentle slow-moving highlight along the curve */}
        <path
          d="M -40 405 C 210 395, 330 235, 550 235 C 770 235, 955 378, 1480 412"
          pathLength={1000}
          stroke="#34D399"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="180 1220"
          className="animate-hero-curve-flow"
        />
      </svg>
    </div>
  );
}
