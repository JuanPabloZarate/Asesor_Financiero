'use client';

import React from 'react';

export default function HeroAmbientBg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#020617] via-[#0F172A] to-[#020617]"
    >
      {/* Top subtle emerald horizon line & glow for clean header-to-hero transition */}
      <div
        className="absolute inset-x-0 top-0 h-32 sm:h-40"
        style={{
          background:
            'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(16, 185, 129, 0.12) 0%, transparent 75%)',
        }}
      />

      {/* Primary soft breathing emerald glow (top-right) */}
      <div
        className="animate-hero-breath-primary absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full sm:-top-28 sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.14) 0%, rgba(16, 185, 129, 0.04) 42%, transparent 72%)',
        }}
      />

      {/* Secondary soft breathing emerald glow (bottom-left) */}
      <div
        className="animate-hero-breath-secondary absolute -bottom-28 -left-24 h-[320px] w-[320px] rounded-full sm:-bottom-36 sm:h-[520px] sm:w-[520px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.03) 45%, transparent 72%)',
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
            'radial-gradient(ellipse 82% 72% at 50% 45%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 82% 72% at 50% 45%, black 20%, transparent 100%)',
        }}
      />

      {/* Minimalist SVG curve: rising credit installment stabilizing smoothly downward */}
      <svg
        viewBox="0 0 1440 560"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-90 sm:opacity-100"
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

      {/* Bottom soft fade & hairline for clean hero-to-footer transition */}
      <div
        className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#020617] via-[#020617]/60 to-transparent sm:h-28"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-500/25 to-transparent"
      />
    </div>
  );
}
