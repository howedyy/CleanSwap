"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, CheckCircle2, Phone, Snowflake, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isMobileDevice, prefersReducedMotion } from "@/components/3d/webgl-check";
import { useQuote } from "@/components/quote/quote-provider";
import { Button } from "@/components/ui/button";
import { Card3D } from "@/components/ui/card-3d";
import { CHRISTMAS_OFFER } from "@/lib/seasonal";
import { SITE } from "@/lib/site";

type SpriteKind = 0 | 1 | 2;

interface SnowFlakeParticle {
  x: number; // normalized [-0.65, 0.65]
  y: number; // normalized [-0.65, 0.65]
  z: number; // depth in [0.2, 1.0]
  baseSize: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  opacity: number;
  kind: SpriteKind;
}

function createSnowSprites(): HTMLCanvasElement[] {
  const makeCanvas = (size: number, draw: (ctx: CanvasRenderingContext2D, r: number) => void) => {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.translate(size / 2, size / 2);
      draw(ctx, size * 0.42);
    }
    return c;
  };

  // 0: 6-point dendritic crystal
  const crystal = makeCanvas(56, (ctx, r) => {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(125, 211, 252, 0.85)";
    ctx.shadowBlur = 4;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.stroke();

      ctx.lineWidth = 1.4;
      for (const frac of [0.46, 0.74]) {
        const y = -r * frac;
        const arm = r * (frac === 0.46 ? 0.28 : 0.2);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(-arm * 0.8, y - arm * 0.65);
        ctx.moveTo(0, y);
        ctx.lineTo(arm * 0.8, y - arm * 0.65);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 1: 8-point frost star
  const star = makeCanvas(48, (ctx, r) => {
    ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(56, 189, 248, 0.75)";
    ctx.shadowBlur = 4;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.lineWidth = i % 2 === 0 ? 1.9 : 1.3;
      const len = i % 2 === 0 ? r : r * 0.68;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -len);
      ctx.stroke();
      ctx.restore();
    }
  });

  // 2: Soft glowing snowdrop orb
  const orb = makeCanvas(40, (ctx, r) => {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.42, "rgba(186, 230, 253, 0.68)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  });

  return [crystal, star, orb];
}

function createSnowParticles(count: number): SnowFlakeParticle[] {
  return Array.from({ length: count }, () => {
    const kindRoll = Math.random();
    const kind: SpriteKind = kindRoll < 0.42 ? 0 : kindRoll < 0.7 ? 1 : 2;
    return {
      x: (Math.random() - 0.5) * 1.3,
      y: (Math.random() - 0.5) * 1.3,
      z: 0.2 + Math.random() * 0.8,
      baseSize: kind === 2 ? 9 + Math.random() * 11 : 12 + Math.random() * 14,
      fallSpeed: 0.0014 + Math.random() * 0.0022,
      swayAmp: 0.018 + Math.random() * 0.036,
      swayFreq: 0.6 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      opacity: 0.42 + Math.random() * 0.48,
      kind,
    };
  });
}

export function ChristmasOfferBox() {
  const { requestQuote } = useQuote();
  const boxRef = useRef<HTMLDivElement>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = snowCanvasRef.current;
    if (!box || !canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = prefersReducedMotion();
    const compact = isMobileDevice() || window.innerWidth < 768;
    const sprites = createSnowSprites();
    const particles = createSnowParticles(compact ? 40 : 85);

    let animId = 0;
    let isVisible = true;
    let clock = 0;
    let scrollBoost = 0;
    let lastScrollY = window.scrollY || 0;
    let width = box.clientWidth;
    let height = box.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = box.clientWidth;
      height = box.clientHeight;
      if (width <= 0 || height <= 0) return;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    };

    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      const delta = Math.abs(scrollY - lastScrollY);
      lastScrollY = scrollY;
      scrollBoost = Math.min(2.6, Math.max(scrollBoost, delta * 0.03));
    };

    const drawFrame = () => {
      clock += reducedMotion ? 0.004 : 0.018;
      scrollBoost *= 0.92;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const speedMult = reducedMotion ? 0.25 : 1 + scrollBoost;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.y += p.fallSpeed * speedMult * (0.55 + p.z * 0.85);
          p.z += (0.0005 + scrollBoost * 0.0014) * (0.4 + p.z * 0.6);
          p.rot += p.rotSpeed * (1 + scrollBoost * 0.45);

          if (p.y > 0.66) {
            p.y = -0.66;
            p.x = (Math.random() - 0.5) * 1.3;
            p.z = 0.2 + Math.random() * 0.8;
          }
          if (p.z > 1.08) {
            p.z = 0.2 + Math.random() * 0.25;
            p.x = (Math.random() - 0.5) * 1.3;
            p.y = -0.65 + Math.random() * 0.35;
          }
        }

        const perspective = 0.55 + p.z * 1.15;
        const sway = reducedMotion ? 0 : Math.sin(clock * p.swayFreq + p.phase) * p.swayAmp;
        const screenX = width * 0.5 + (p.x + sway) * width * 0.78 * perspective;
        const screenY = height * 0.5 + p.y * height * 0.82 * perspective;
        const size = p.baseSize * (0.45 + p.z * 0.95);

        if (screenX < -size || screenX > width + size || screenY < -size || screenY > height + size) {
          continue;
        }

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.opacity;
        ctx.drawImage(sprites[p.kind], -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = () => {
      if (!isVisible) {
        animId = 0;
        return;
      }
      drawFrame();
      if (!reducedMotion) {
        animId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (reducedMotion) {
        drawFrame();
        return;
      }
      if (!animId && isVisible) {
        animId = requestAnimationFrame(tick);
      }
    };

    syncSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            if (reducedMotion) drawFrame();
          })
        : null;
    resizeObserver?.observe(box);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries.some((entry) => entry.isIntersecting);
              if (isVisible) {
                startLoop();
              } else if (animId) {
                cancelAnimationFrame(animId);
                animId = 0;
              }
            },
            { rootMargin: "120px" }
          )
        : null;
    intersectionObserver?.observe(box);

    window.addEventListener("scroll", handleScroll, { passive: true });
    startLoop();

    return () => {
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener("scroll", handleScroll);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, []);

  return (
    <>
      <div
        ref={boxRef}
        className="relative overflow-hidden rounded-3xl border border-sky-300/45 bg-linear-to-br from-[#061a33] via-[#0a2b52] to-[#08355c] p-6 sm:p-10 shadow-2xl"
      >
        {/* Ambient winter frost glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-sky-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-cyan-400/15 blur-3xl"
        />

        {/* Foreground 3D Falling Snow Canvas */}
        <canvas
          ref={snowCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          {/* Left Column: Festive Celebration Details & Price List */}
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/40 bg-sky-400/15 px-3.5 py-1 text-xs font-semibold text-sky-100 backdrop-blur-md">
              <Snowflake className="size-3.5 text-sky-300" />
              Christmas &amp; New Year Celebration Offer
            </span>

            <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Christmas Carpets &amp; Upholstery Special
            </h3>

            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-sky-100/85 sm:text-base">
              Celebrate the festive season with spotless carpets, sofas, rugs, and stairs across
              Norfolk, Suffolk, Cambridgeshire &amp; Cambridge — backed by our family-run care and
              eco-friendly cleaning solutions.
            </p>

            {/* Festive Price List Grid */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {CHRISTMAS_OFFER.items.map((item, idx) => (
                <div
                  key={item.title}
                  className={`flex items-center justify-between gap-3 rounded-2xl border border-sky-200/20 bg-slate-950/45 px-4 py-3 backdrop-blur-sm ${
                    idx === CHRISTMAS_OFFER.items.length - 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="text-xs text-sky-200/75">{item.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-xl border border-sky-300/40 bg-sky-400/20 px-3 py-1 text-sm font-bold text-sky-100">
                    {item.price}
                  </span>
                </div>
              ))}
            </div>

            {/* Trust Highlights */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              {CHRISTMAS_OFFER.highlights.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/25 bg-white/10 px-3 py-1 text-xs font-medium text-sky-50"
                >
                  <CheckCircle2 className="size-3.5 text-sky-300" />
                  {label}
                </span>
              ))}
            </div>

            {/* CTA Row */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Button
                size="lg"
                onClick={() => requestQuote(CHRISTMAS_OFFER.quoteSubject)}
                className="group bg-linear-to-r from-sky-400 to-teal-400 text-slate-950 font-bold hover:from-sky-300 hover:to-teal-300 shadow-xl"
              >
                Claim Christmas Offer
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <a
                href={SITE.phoneHref}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-200/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Phone className="size-4 text-sky-300" />
                {SITE.phoneDisplay}
              </a>
            </div>
          </div>

          {/* Right Column: Interactive 3D Christmas Offer Poster */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <Card3D depth={10} glare className="w-full max-w-[340px] sm:max-w-[370px] rounded-2xl">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Enlarge Christmas Carpets and Upholstery Price List poster"
                className="group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl ring-2 ring-sky-200/75 shadow-[0_24px_60px_-12px_rgba(56,189,248,0.5)] focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CHRISTMAS_OFFER.posterSrc}
                  alt={CHRISTMAS_OFFER.posterAlt}
                  width={CHRISTMAS_OFFER.posterWidth}
                  height={CHRISTMAS_OFFER.posterHeight}
                  className="h-auto w-full object-cover"
                />
              </button>
            </Card3D>
            <p className="mt-3 text-center text-xs text-sky-200/80">
              Tap poster to view full price list
            </p>
          </div>
        </div>
      </div>

      {/* Poster Lightbox Dialog */}
      <Dialog.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="cs-overlay fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm" />
          <Dialog.Content
            className="cs-modal fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border border-sky-300/35 bg-slate-950 shadow-2xl focus:outline-none"
            aria-describedby={undefined}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <Dialog.Title className="flex items-center gap-2 font-display text-sm font-bold text-white sm:text-base">
                <Snowflake className="size-4 text-sky-300" />
                Christmas Carpets &amp; Upholstery Price List
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close"
                className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <X className="size-5" />
              </Dialog.Close>
            </div>

            <div className="overflow-y-auto p-4 flex justify-center bg-[#041224]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={CHRISTMAS_OFFER.posterSrc}
                alt={CHRISTMAS_OFFER.posterAlt}
                width={CHRISTMAS_OFFER.posterWidth}
                height={CHRISTMAS_OFFER.posterHeight}
                className="max-h-[70dvh] w-auto rounded-2xl object-contain ring-1 ring-sky-200/50"
              />
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-950 px-5 py-4 sm:flex-row">
              <Button
                size="lg"
                className="group flex-1 bg-linear-to-r from-sky-400 to-teal-400 text-slate-950 font-bold hover:from-sky-300 hover:to-teal-300"
                onClick={() => {
                  setLightboxOpen(false);
                  requestQuote(CHRISTMAS_OFFER.quoteSubject);
                }}
              >
                Claim Christmas Offer
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button asChild size="lg" variant="outline" className="border-slate-700 bg-slate-900 text-white hover:bg-slate-800">
                <a href={SITE.phoneHref}>
                  <Phone className="size-4 text-sky-300" />
                  {SITE.phoneDisplay}
                </a>
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
