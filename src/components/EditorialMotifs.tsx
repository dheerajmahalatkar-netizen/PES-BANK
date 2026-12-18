import React, { useState } from 'react';

export const APP_LOGO_URL = '/assets/aistudio/image_e751f558.png';

/**
 * Official PES BANK application logo badge rendered cleanly on dark or light surfaces.
 */
export const BrandLogo: React.FC<{
  sizeClass?: string;
  className?: string;
  alt?: string;
}> = ({ sizeClass = 'w-8 h-8', className = '', alt = 'PES BANK logo' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-white ring-1 ring-[#FF6B00]/50 shrink-0 ${sizeClass} ${className}`}
        aria-label={alt}
      >
        <SparkleIcon className="w-[62%] h-[62%] text-[#FF6B00]" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-white p-0.5 ring-1 ring-[#FF6B00]/45 shadow-[0_2px_8px_rgba(6,35,35,0.22)] overflow-hidden shrink-0 ${sizeClass} ${className}`}
    >
      <img
        src={APP_LOGO_URL}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain rounded-full"
      />
    </span>
  );
};

/**
 * Crisp 4-point sparkle star SVG used as brand mark and editorial section anchor.
 */
export const SparkleIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 text-[#FF6B00]',
}) => (
  <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16 1C17.2 10.5 21.5 14.8 31 16C21.5 17.2 17.2 21.5 16 31C14.8 21.5 10.5 17.2 1 16C10.5 14.8 14.8 10.5 16 1Z" />
  </svg>
);

/**
 * Signature Signal Orange (#FF6B00) circular badge with 4-point star cutout,
 * matching the editorial print motif across the reference slides.
 */
export const SparkleBadge: React.FC<{
  sizeClass?: string;
  cutoutColor?: string;
  className?: string;
}> = ({ sizeClass = 'w-12 h-12', cutoutColor = '#062323', className = '' }) => (
  <div
    className={`rounded-full bg-[#FF6B00] flex items-center justify-center shadow-[0_12px_28px_rgba(6,35,35,0.35)] ${sizeClass} ${className}`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 32 32" className="w-[82%] h-[82%]" fill={cutoutColor}>
      <path d="M16 1.5C17.4 10.8 21.2 14.6 30.5 16C21.2 17.4 17.4 21.2 16 30.5C14.6 21.2 10.8 17.4 1.5 16C10.8 14.6 14.6 10.8 16 1.5Z" />
    </svg>
  </div>
);

/**
 * Concentric parallel-arc geometric line art motif for corners of editorial panels and cards.
 */
export const ConcentricArcs: React.FC<{
  corner: 'top-right' | 'bottom-left' | 'top-left' | 'bottom-right';
  strokeColor?: string;
  className?: string;
}> = ({ corner, strokeColor = '#C7D0CE', className = '' }) => {
  const rotation =
    corner === 'top-right'
      ? 'rotate(0deg)'
      : corner === 'bottom-left'
        ? 'rotate(180deg)'
        : corner === 'top-left'
          ? 'rotate(270deg)'
          : 'rotate(90deg)';

  return (
    <svg
      viewBox="0 0 180 180"
      className={`pointer-events-none select-none ${className}`}
      style={{ transform: rotation }}
      fill="none"
      aria-hidden="true"
    >
      {[26, 42, 58, 74, 90, 106].map((r) => (
        <path
          key={r}
          d={`M ${180 - r} 0 V ${82 - r * 0.15} A ${r} ${r} 0 0 0 180 ${82 - r * 0.15 + r}`}
          stroke={strokeColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
};

interface ParallaxState {
  rx: number;
  ry: number;
}

/**
 * Hero Right Visual: Rounded-bottom U-arch masked monochrome neo-classical bank facade
 * cropped cleanly from the reference architectural plate, layered with 3D floating currency coins
 * and interactive mouse parallax.
 */
export const HeroArchVisual: React.FC<{ parallax: ParallaxState }> = ({ parallax }) => (
  <div
    className="relative w-full max-w-[440px] mx-auto transition-transform duration-200 ease-out"
    style={{
      transform: `perspective(1200px) rotateX(${parallax.rx}deg) rotateY(${parallax.ry}deg)`,
      transformStyle: 'preserve-3d',
    }}
  >
    {/* U-Arch Mask Container */}
    <div className="relative w-full aspect-[4/5] rounded-b-full overflow-hidden border border-[#062323]/15 bg-[#1B2222] shadow-[0_28px_60px_rgba(6,35,35,0.28)]">
      <svg
        viewBox="956 86 544 694"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Monochrome neo-classical bank columns framed inside an architectural arch"
      >
        <image
          href="/assets/aistudio/image_1a95b120.png"
          width="1600"
          height="900"
          preserveAspectRatio="none"
        />
      </svg>
    </div>

    {/* 3D Floating Metallic Glass Sphere + Currency Tokens */}
    <div
      className="animate-float-slow absolute -top-5 -left-6 sm:-left-10 z-20 w-16 h-16 rounded-full border border-white/60 shadow-[0_18px_36px_rgba(6,35,35,0.35)] flex items-center justify-center font-mono-num text-xl font-bold text-[#062323]"
      style={{
        transform: 'translateZ(50px)',
        background:
          'radial-gradient(circle at 30% 28%, #FFFFFF 0%, #D9DBDA 48%, #7F8C8B 100%)',
      }}
      aria-hidden="true"
    >
      ₹
    </div>

    <div
      className="animate-float-slow-alt absolute top-20 -right-4 sm:-right-7 z-20 w-12 h-12 rounded-full border border-white/50 shadow-[0_14px_28px_rgba(6,35,35,0.35)] flex items-center justify-center font-mono-num text-base font-bold text-white"
      style={{
        transform: 'translateZ(42px)',
        background:
          'radial-gradient(circle at 32% 30%, #4E5D5C 0%, #1F2C2B 60%, #091313 100%)',
      }}
      aria-hidden="true"
    >
      $
    </div>

    <div
      className="animate-orbit-drift absolute bottom-20 -right-3 sm:-right-6 z-20 w-11 h-11 rounded-full border border-white/55 shadow-[0_14px_28px_rgba(6,35,35,0.32)] flex items-center justify-center font-mono-num text-sm font-bold text-[#062323]"
      style={{
        transform: 'translateZ(36px)',
        background:
          'radial-gradient(circle at 32% 28%, #F4F5F5 0%, #C7D0CE 55%, #758280 100%)',
      }}
      aria-hidden="true"
    >
      £
    </div>

    {/* Signature Signal Orange 4-Point Sparkle Badge overlapping bottom-left split boundary */}
    <div
      className="absolute -bottom-3 -left-5 sm:-left-8 z-30"
      style={{ transform: 'translateZ(65px)' }}
    >
      <SparkleBadge sizeClass="w-14 h-14" cutoutColor="#062323" />
    </div>
  </div>
);

/**
 * About Section Left Visual: Rounded-top arch frame displaying the 3D silver banking orb
 * surrounded by orbiting CBS & currency tokens.
 */
export const AboutVaultVisual: React.FC = () => (
  <div className="relative w-full max-w-[430px] mx-auto">
    <div className="relative w-full aspect-[4/5] rounded-t-full overflow-hidden border border-[#062323]/15 bg-[#9AA0A0] shadow-[0_28px_56px_rgba(6,35,35,0.22)]">
      <svg
        viewBox="212 76 512 690"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="3D metallic banking sphere surrounded by orbiting financial tokens"
      >
        <image
          href="/assets/aistudio/image_afc19f9a.png"
          width="1600"
          height="900"
          preserveAspectRatio="none"
        />
      </svg>
    </div>

    {/* Interactive Orbiting Core Banking Rail Tokens */}
    <div
      className="animate-float-slow absolute top-14 -right-4 sm:-right-7 z-20 rounded-full bg-[#062323] border border-[#C7D0CE]/40 px-3.5 py-1.5 font-mono-num text-xs font-bold text-white shadow-lg"
      aria-hidden="true"
    >
      ₹ · RTGS
    </div>
    <div
      className="animate-float-slow-alt absolute bottom-24 -left-4 sm:-left-7 z-20 rounded-full bg-[#062323] border border-[#C7D0CE]/40 px-3.5 py-1.5 font-mono-num text-xs font-bold text-white shadow-lg"
      aria-hidden="true"
    >
      NEFT · IMPS
    </div>
    <div
      className="animate-orbit-drift absolute bottom-8 -right-3 sm:-right-5 z-20 rounded-full bg-white border border-[#062323]/20 px-3.5 py-1.5 font-mono-num text-xs font-bold text-[#062323] shadow-lg"
      aria-hidden="true"
    >
      KYC · AML
    </div>
  </div>
);

/**
 * Why Choose Section Left Visual: High-contrast black circular cutout with monochrome 3D bank
 * building & % metallic emblem, layered over subtle animated ledger dots and orange sparkle badge.
 */
export const WhyChooseCircleVisual: React.FC = () => (
  <div className="relative w-full max-w-[440px] mx-auto">
    <div className="relative w-full aspect-square rounded-full overflow-hidden bg-black border border-[#062323]/20 shadow-[0_28px_56px_rgba(6,35,35,0.28)]">
      <svg
        viewBox="8 16 722 722"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Monochrome 3D bank building and percentage emblem held in hand inside black circular frame"
      >
        <image
          href="/assets/aistudio/image_e38334c8.png"
          width="1600"
          height="900"
          preserveAspectRatio="none"
        />
      </svg>

      {/* Subtle animated ledger dots overlay */}
      <div
        className="absolute top-6 inset-x-0 flex justify-center gap-2.5 pointer-events-none"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4].map((idx) => (
          <span
            key={idx}
            className="w-1.5 h-1.5 rounded-full bg-[#FF6B00]/80 animate-pulse"
            style={{ animationDelay: `${idx * 220}ms` }}
          />
        ))}
      </div>
    </div>

    <div className="absolute bottom-5 right-5 z-20">
      <SparkleBadge sizeClass="w-12 h-12" cutoutColor="#062323" />
    </div>
  </div>
);
