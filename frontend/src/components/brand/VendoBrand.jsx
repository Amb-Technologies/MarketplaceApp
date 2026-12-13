import React from 'react'

export function VendoLogo({ className = '', showTagline = false, light = false }) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 52 52" role="img" aria-label="Vendo mark" className="h-10 w-10 shrink-0">
        <rect width="52" height="52" rx="15" fill="#14283F" />
        <path d="M15 21h22l-2 22H17l-2-22Z" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinejoin="round"/>
        <path d="M19 21v-4.5a7 7 0 0 1 14 0V21" fill="none" stroke="#FFB547" strokeWidth="2.8" strokeLinecap="round"/>
        <path d="m19.5 29 6.5 7 8.5-10" fill="none" stroke="#22C7B8" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <span className="flex min-w-0 flex-col leading-none">
        <span className={`text-[27px] font-extrabold tracking-[-1.4px] ${light ? 'text-white' : 'text-[#14283F]'}`}>Vendo</span>
        {showTagline && (
          <span className={`mt-1 text-[9px] font-semibold tracking-[.15px] ${light ? 'text-white/70' : 'text-[#64748B]'}`}>
            Everything You Need. One Place.
          </span>
        )}
      </span>
    </div>
  )
}

export function VendoArtwork({ className = '' }) {
  return (
    <div className={`relative flex min-h-[390px] h-full flex-col justify-between overflow-hidden rounded-2xl bg-[#14283F] p-7 text-white sm:p-9 ${className}`}>
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#22C7B8]/20 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#FFB547]/15 blur-2xl" />
      <div className="relative z-10">
        <VendoLogo light />
        <p className="mt-12 max-w-sm text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Your next great find is closer than you think.
        </p>
        <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">
          Discover, connect with sellers and shop what you love — all in one place.
        </p>
      </div>
      <div className="relative z-10 mx-auto mt-8 w-full max-w-[330px]">
        <svg viewBox="0 0 340 220" role="img" aria-label="Illustration of the Vendo marketplace app" className="h-auto w-full">
          <ellipse cx="170" cy="202" rx="132" ry="10" fill="#081827" opacity=".45"/>
          <rect x="105" y="4" width="132" height="204" rx="22" fill="#F8FAFC" stroke="#D8E3EA" strokeWidth="3"/>
          <rect x="116" y="17" width="110" height="180" rx="13" fill="#EFF5F7"/>
          <rect x="151" y="11" width="40" height="5" rx="2.5" fill="#A7B5C1"/>
          <rect x="128" y="32" width="86" height="21" rx="7" fill="#fff"/>
          <circle cx="139" cy="42.5" r="5" fill="#22C7B8"/>
          <rect x="149" y="39" width="52" height="6" rx="3" fill="#CBD5E1"/>
          <rect x="128" y="63" width="86" height="48" rx="9" fill="#DDF5F1"/>
          <path d="M151 98V82l12-10 12 10v16h-24Z" fill="#22AFA3"/>
          <path d="M158 98V86h10v12" fill="#F8FAFC"/>
          <rect x="128" y="119" width="39" height="34" rx="7" fill="#fff"/>
          <rect x="174" y="119" width="40" height="34" rx="7" fill="#fff"/>
          <rect x="134" y="125" width="27" height="18" rx="4" fill="#FCE8C5"/>
          <rect x="180" y="125" width="28" height="18" rx="4" fill="#DCE8F8"/>
          <rect x="134" y="146" width="20" height="3" rx="1.5" fill="#AAB8C4"/>
          <rect x="180" y="146" width="20" height="3" rx="1.5" fill="#AAB8C4"/>
          <rect x="128" y="162" width="86" height="24" rx="7" fill="#14283F"/>
          <rect x="143" y="171" width="56" height="6" rx="3" fill="#fff" opacity=".9"/>
          <g transform="translate(24 90)">
            <rect width="92" height="48" rx="12" fill="#fff"/>
            <circle cx="23" cy="24" r="12" fill="#DDF5F1"/>
            <path d="M18 24h10m-5-5v10" stroke="#119D91" strokeWidth="2.4" strokeLinecap="round"/>
            <rect x="43" y="17" width="37" height="5" rx="2.5" fill="#64748B"/>
            <rect x="43" y="26" width="28" height="4" rx="2" fill="#CBD5E1"/>
          </g>
          <g transform="translate(226 54)">
            <rect width="90" height="48" rx="12" fill="#fff"/>
            <circle cx="23" cy="24" r="12" fill="#FFF1D9"/>
            <path d="M18 25h10m-8-4h6m-5 8h4" stroke="#D28A21" strokeWidth="2" strokeLinecap="round"/>
            <rect x="43" y="17" width="35" height="5" rx="2.5" fill="#64748B"/>
            <rect x="43" y="26" width="27" height="4" rx="2" fill="#CBD5E1"/>
          </g>
          <circle cx="83" cy="48" r="5" fill="#22C7B8"/>
          <circle cx="275" cy="157" r="7" fill="#FFB547"/>
        </svg>
      </div>
      <p className="relative z-10 mt-5 text-xs font-medium tracking-wide text-white/55">EVERYTHING YOU NEED. ONE PLACE.</p>
    </div>
  )
}
