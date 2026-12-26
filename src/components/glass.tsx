import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';

const STUDIO_STYLE_ID = 'agy-glass-studio-styles';

const STUDIO_GLASS_CSS = `
@property --agy-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

@keyframes agyGlassSpin {
  0% { --agy-angle: 0deg; background-position: 0% 50%; }
  50% { --agy-angle: 180deg; background-position: 100% 50%; }
  100% { --agy-angle: 360deg; background-position: 0% 50%; }
}

@keyframes agyAuraFloat {
  0%, 100% { transform: translate3d(-6%, 0, 0) scale(1); opacity: 0.55; }
  50% { transform: translate3d(6%, -4%, 0) scale(1.06); opacity: 0.85; }
}

@keyframes agyDotPulse {
  0%, 100% { transform: scale(1); opacity: 0.85; }
  50% { transform: scale(1.38); opacity: 1; }
}

@keyframes agyTopSheen {
  0% { transform: translateX(-120%); opacity: 0; }
  25% { opacity: 0.9; }
  75% { opacity: 0.9; }
  100% { transform: translateX(220%); opacity: 0; }
}

@keyframes agyPopoverIn {
  from { opacity: 0; transform: translateY(8px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes agyToolPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(0, 188, 212, 0.22), 0 4px 14px rgba(0, 0, 0, 0.08); }
  50% { box-shadow: 0 0 18px 2px rgba(0, 188, 212, 0.28), 0 4px 16px rgba(253, 214, 99, 0.16); }
}

.agy-studio-bg[data-theme="dark"] {
  background-image:
    radial-gradient(ellipse 65% 45% at 15% 0%, rgba(66, 133, 244, 0.13), transparent 65%),
    radial-gradient(ellipse 55% 40% at 88% 12%, rgba(0, 188, 212, 0.1), transparent 65%),
    radial-gradient(ellipse 60% 45% at 50% 100%, rgba(124, 77, 255, 0.09), transparent 70%);
}

.agy-studio-bg[data-theme="light"] {
  background-image:
    radial-gradient(ellipse 65% 45% at 15% 0%, rgba(26, 115, 232, 0.11), transparent 65%),
    radial-gradient(ellipse 55% 40% at 88% 12%, rgba(0, 150, 136, 0.09), transparent 65%),
    radial-gradient(ellipse 60% 45% at 50% 100%, rgba(123, 97, 255, 0.07), transparent 70%);
}

/* Glass Topbar */
.agy-glass-topbar {
  position: relative;
  z-index: 20;
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
  transition: background-color 220ms ease, border-color 220ms ease;
}

.agy-glass-topbar[data-theme="dark"] {
  background: linear-gradient(
    90deg,
    rgba(19, 25, 34, 0.82) 0%,
    rgba(22, 30, 42, 0.72) 50%,
    rgba(19, 25, 34, 0.82) 100%
  );
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28), inset 0 -1px 0 rgba(138, 180, 248, 0.12);
}

.agy-glass-topbar[data-theme="light"] {
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.78) 0%,
    rgba(241, 246, 254, 0.68) 50%,
    rgba(255, 255, 255, 0.78) 100%
  );
  border-bottom: 1px solid rgba(26, 115, 232, 0.14);
  box-shadow: 0 6px 22px rgba(26, 115, 232, 0.08), inset 0 -1px 0 rgba(255, 255, 255, 0.9);
}

.agy-logo-orb {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: linear-gradient(135deg, #4285f4, #26c6da, #00897b);
  box-shadow: 0 0 12px rgba(38, 198, 218, 0.55);
  animation: agyDotPulse 3.2s ease-in-out infinite;
}

.agy-glass-controlbar {
  backdrop-filter: blur(16px) saturate(170%);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
}

/* Composer Dock & Shell */
.agy-glass-dock {
  position: relative;
  pointer-events: none;
}
.agy-glass-dock > * {
  pointer-events: auto;
}

.agy-glass-aura {
  position: absolute;
  inset: -14px 12px -8px 12px;
  border-radius: 32px;
  filter: blur(26px);
  pointer-events: none;
  z-index: 0;
  animation: agyAuraFloat 9s ease-in-out infinite;
  transition: opacity 280ms ease, filter 280ms ease;
}

.agy-glass-shell {
  position: relative;
  z-index: 1;
  border-radius: 22px;
  padding: 1.5px;
  background-image: conic-gradient(
    from var(--agy-angle),
    rgba(26, 115, 232, 0.35),
    rgba(0, 188, 212, 0.25),
    rgba(255, 255, 255, 0.22),
    rgba(0, 121, 107, 0.28),
    rgba(26, 115, 232, 0.35)
  );
  background-size: 200% 200%;
  animation: agyGlassSpin 14s linear infinite;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease, filter 260ms ease;
}

.agy-glass-shell[data-theme="dark"] {
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45), 0 2px 12px rgba(26, 115, 232, 0.14);
}
.agy-glass-shell[data-theme="light"] {
  box-shadow: 0 12px 32px rgba(26, 115, 232, 0.12), 0 2px 10px rgba(15, 23, 42, 0.06);
}

.agy-glass-shell[data-state="focused"] {
  transform: translateY(-1.5px);
  background-image: conic-gradient(
    from var(--agy-angle),
    #4285f4,
    #26c6da,
    rgba(255, 255, 255, 0.72),
    #00897b,
    #7b61ff,
    #4285f4
  );
  animation-duration: 7.5s;
}
.agy-glass-shell[data-theme="dark"][data-state="focused"] {
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55), 0 0 28px rgba(66, 133, 244, 0.28), 0 0 12px rgba(38, 198, 218, 0.2);
}
.agy-glass-shell[data-theme="light"][data-state="focused"] {
  box-shadow: 0 16px 38px rgba(26, 115, 232, 0.2), 0 0 22px rgba(0, 188, 212, 0.16);
}

.agy-glass-shell[data-state="running"] {
  transform: translateY(-1.5px);
  background-image: conic-gradient(
    from var(--agy-angle),
    #4285f4,
    #00e5ff,
    #ffd54f,
    #26a69a,
    #7c4dff,
    #4285f4
  );
  animation-duration: 2.8s;
}
.agy-glass-shell[data-theme="dark"][data-state="running"] {
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.58), 0 0 32px rgba(0, 229, 255, 0.26), 0 0 14px rgba(253, 214, 99, 0.18);
}
.agy-glass-shell[data-theme="light"][data-state="running"] {
  box-shadow: 0 16px 40px rgba(26, 115, 232, 0.22), 0 0 24px rgba(0, 188, 212, 0.2);
}

.agy-glass-inner {
  position: relative;
  border-radius: 20.5px;
  overflow: hidden;
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
  transition: background-color 220ms ease, border-color 220ms ease;
}
.agy-glass-inner[data-theme="dark"] {
  background: linear-gradient(165deg, rgba(28, 36, 48, 0.72) 0%, rgba(16, 21, 29, 0.64) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.agy-glass-inner[data-theme="light"] {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.8) 0%, rgba(241, 246, 253, 0.68) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

.agy-glass-sheen {
  position: absolute;
  top: 0;
  left: 0;
  width: 45%;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.88), transparent);
  animation: agyTopSheen 2.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

.agy-glass-popover {
  backdrop-filter: blur(24px) saturate(185%);
  -webkit-backdrop-filter: blur(24px) saturate(185%);
  animation: agyPopoverIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

/* Glass Hero Card */
.agy-glass-hero-shell {
  position: relative;
  border-radius: 24px;
  padding: 1.5px;
  background-image: conic-gradient(
    from var(--agy-angle),
    rgba(66, 133, 244, 0.55),
    rgba(38, 198, 218, 0.42),
    rgba(255, 255, 255, 0.55),
    rgba(124, 77, 255, 0.38),
    rgba(66, 133, 244, 0.55)
  );
  animation: agyGlassSpin 16s linear infinite;
}
.agy-glass-hero-shell[data-theme="dark"] {
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.45), 0 0 36px rgba(66, 133, 244, 0.16);
}
.agy-glass-hero-shell[data-theme="light"] {
  box-shadow: 0 18px 42px rgba(26, 115, 232, 0.14), 0 0 28px rgba(0, 188, 212, 0.1);
}
.agy-glass-hero-inner {
  position: relative;
  border-radius: 22.5px;
  overflow: hidden;
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
}
.agy-glass-hero-inner[data-theme="dark"] {
  background: linear-gradient(155deg, rgba(26, 34, 48, 0.78) 0%, rgba(16, 22, 30, 0.68) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.agy-glass-hero-inner[data-theme="light"] {
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.84) 0%, rgba(238, 244, 253, 0.72) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96);
}

/* Glass Tool Pills */
.agy-glass-tool {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  backdrop-filter: blur(18px) saturate(175%);
  -webkit-backdrop-filter: blur(18px) saturate(175%);
  transition: transform 160ms ease, border-color 180ms ease, box-shadow 200ms ease;
}
.agy-glass-tool:hover {
  transform: translateY(-1px);
}
.agy-glass-tool[data-theme="dark"] {
  background: linear-gradient(160deg, rgba(26, 33, 44, 0.72), rgba(16, 21, 29, 0.62));
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.agy-glass-tool[data-theme="light"] {
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.78), rgba(242, 247, 254, 0.64));
  border: 1px solid rgba(26, 115, 232, 0.14);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 2px 10px rgba(26, 115, 232, 0.05);
}
.agy-glass-tool[data-state="active"] {
  border-color: rgba(0, 188, 212, 0.55) !important;
  animation: agyToolPulse 1.8s ease-in-out infinite;
}
.agy-glass-tool[data-state="error"] {
  border-color: rgba(242, 139, 130, 0.65) !important;
}

/* Glass Agent & User Cards */
.agy-glass-card {
  position: relative;
  border-radius: 18px;
  overflow: hidden;
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  transition: box-shadow 220ms ease, border-color 220ms ease;
}
.agy-glass-card[data-theme="dark"] {
  background: linear-gradient(165deg, rgba(24, 30, 40, 0.78), rgba(16, 20, 27, 0.68));
  border: 1px solid rgba(255, 255, 255, 0.11);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}
.agy-glass-card[data-theme="light"] {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.84), rgba(244, 248, 255, 0.72));
  border: 1px solid rgba(26, 115, 232, 0.14);
  box-shadow: 0 8px 22px rgba(26, 115, 232, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.94);
}
.agy-glass-card[data-state="running"] {
  border-color: rgba(0, 188, 212, 0.45) !important;
  box-shadow: 0 0 24px rgba(0, 188, 212, 0.15), 0 8px 24px rgba(0, 0, 0, 0.18) !important;
}

.agy-glass-code {
  border-radius: 14px;
  overflow: hidden;
  backdrop-filter: blur(14px) saturate(160%);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
}
.agy-glass-code[data-theme="dark"] {
  background: rgba(9, 13, 20, 0.88);
  border: 1px solid rgba(138, 180, 248, 0.18);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.agy-glass-code[data-theme="light"] {
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(26, 115, 232, 0.24);
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.14);
}

.agy-glass-chip {
  transition: transform 140ms ease, background-color 160ms ease, border-color 160ms ease;
}
.agy-glass-chip:hover {
  transform: translateY(-1px);
}

.agy-glass-send {
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, opacity 160ms ease;
}
.agy-glass-send:hover:not([aria-disabled="true"]) {
  transform: translateY(-1px) scale(1.02);
}
.agy-glass-send:active:not([aria-disabled="true"]) {
  transform: scale(0.97);
}

.agy-glass-dot[data-pulse="true"] {
  animation: agyDotPulse 1.4s ease-in-out infinite;
}

.agy-glass-input textarea,
.agy-glass-input {
  outline: none !important;
  outline-style: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .agy-glass-shell,
  .agy-glass-hero-shell,
  .agy-glass-aura,
  .agy-glass-sheen,
  .agy-glass-popover,
  .agy-glass-tool,
  .agy-glass-dot,
  .agy-logo-orb {
    animation: none !important;
    transition: none !important;
  }
}
`;

export function useGlassStudioStyles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById(STUDIO_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STUDIO_STYLE_ID;
    style.textContent = STUDIO_GLASS_CSS;
    document.head.appendChild(style);
  }, []);
}

export function GlassDiv({
  className,
  style,
  data,
  children,
}: {
  className: string;
  style?: any;
  data?: Record<string, string>;
  children?: React.ReactNode;
}) {
  if (Platform.OS === 'web') {
    const domProps: Record<string, unknown> = { className, style };
    if (data) {
      for (const [k, v] of Object.entries(data)) {
        domProps[`data-${k}`] = v;
      }
    }
    return React.createElement('div', domProps, children);
  }
  return <View style={style}>{children}</View>;
}

export async function copyTextSafely(text: string): Promise<'copied' | 'unavailable' | 'failed'> {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return 'unavailable';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
