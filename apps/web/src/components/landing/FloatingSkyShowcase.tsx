"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import {
  Check,
  PaperPlaneTilt,
  Robot,
  TerminalWindow,
} from "@phosphor-icons/react";
import { IPhoneMockup } from "@/components/ui/iphone-mockup";

/**
 * Mirrors Fruitful November's signature sky + floating tilted iPhone & card parallax (`7ae10bfe`),
 * using our real photorealistic sky-clouds asset + 21st.dev `IPhoneMockup` titanium bezel.
 */
export function FloatingSkyShowcase() {
  const bandRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: bandRef,
    offset: ["start end", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  // Opposite-direction slow physical parallax (transform only)
  const phoneY = useTransform(smooth, [0, 1], [62, -62]);
  const phoneRotate = useTransform(smooth, [0, 1], [-6, 1.5]);
  const cardY = useTransform(smooth, [0, 1], [92, -46]);
  const cardRotate = useTransform(smooth, [0, 1], [4, -2.5]);
  const skyScale = useTransform(smooth, [0, 1], [1.08, 1]);

  return (
    <section
      ref={bandRef}
      className="relative overflow-hidden py-24 md:py-36"
    >
      {/* Photorealistic Sky Clouds Background with seamless mask fade into morphed canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
        }}
      >
        <motion.img
          style={{ scale: skyScale }}
          src="/images/sky-clouds-hero.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[55%]"
          style={{
            background:
              "linear-gradient(to top, rgba(220,235,255,0.92) 0%, rgba(220,235,255,0.58) 52%, transparent 100%)",
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-5">
        {/* Floating Titanium iPhone + Dark Monid Agent Card */}
        <div className="relative mx-auto flex max-w-2xl flex-col items-center justify-center gap-8 sm:flex-row sm:items-center sm:gap-0">
          <motion.div style={{ y: phoneY, rotate: phoneRotate }} className="shrink-0">
            <IPhoneMockup
              model="15-pro"
              color="natural-titanium"
              scale={0.68}
              screenBg="#FFFFFF"
            >
              <div className="flex h-full flex-col justify-between bg-white px-5 pb-5 pt-2">
                <div>
                  <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/images/creator-card-1.jpg"
                        alt="Sample creator"
                        className="h-9 w-9 rounded-full object-cover object-top"
                      />
                      <div>
                        <p className="text-[0.875rem] font-bold text-[#0B0D12]">
                          @maya.builds
                        </p>
                        <p className="font-mono text-[0.7rem] text-[#525866]">
                          Active now · 23h 58m
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold text-[#1E40AF]">
                      Live
                    </span>
                  </div>

                  <div className="mt-5 space-y-3.5 text-[0.875rem] leading-snug">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-[#F7F8FA] px-4 py-3 text-[#0B0D12]">
                      Commented <span className="font-mono font-bold">VIBE</span> on your Reel!
                    </div>
                    <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-[#1D4ED8] px-4 py-3 text-white">
                      Sent the guide right over. Want the Docker Compose file too?
                    </div>
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-[#F7F8FA] px-4 py-3 text-[#0B0D12]">
                      Yes please — maya@studio.example
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 font-mono text-[0.72rem] font-semibold text-[#047857]">
                      <Check className="h-3.5 w-3.5" weight="bold" />
                      Hot lead saved to CRM
                    </div>
                  </div>
                </div>

                <div className="rounded-full border border-[#E4E7EC] bg-[#F7F8FA] px-4 py-2.5 text-[0.8rem] text-[#525866]">
                  Message...
                </div>
              </div>
            </IPhoneMockup>
          </motion.div>

          {/* Overlapping Monid Dark Agent / MCP Card */}
          <motion.div
            style={{ y: cardY, rotate: cardRotate }}
            className="w-[300px] rounded-[24px] border border-white/15 bg-[var(--color-bg-cmd)]/96 p-5 text-white shadow-[0_34px_80px_rgba(11,13,18,0.32)] backdrop-blur-md sm:-ml-12"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-cmd-accent)]">
                <Robot className="h-4 w-4" />
                Remote MCP
              </span>
              <span className="font-mono text-[0.7rem] text-[var(--color-text-inverse-muted)]">
                OAuth 2.1
              </span>
            </div>

            <div className="mt-5 space-y-2 rounded-xl bg-white/8 p-3.5 font-mono text-[0.75rem] leading-relaxed">
              <div className="flex items-center gap-2 text-[var(--color-text-inverse-muted)]">
                <TerminalWindow className="h-3.5 w-3.5 text-[var(--color-cmd-accent)]" />
                <span>inboxhog leads:export</span>
              </div>
              <p className="text-white">
                {`{ "intent": "hot", "email": "saved" }`}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-[var(--color-text-inverse-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <PaperPlaneTilt className="h-3.5 w-3.5 text-[var(--color-cmd-accent)]" />
                Self-host proxy ready
              </span>
              <span className="font-mono">AGPL-3.0</span>
            </div>
          </motion.div>
        </div>

        <div className="mt-16 text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(2.35rem,4.6vw,3.625rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[var(--color-text-primary)] [text-wrap:balance]">
            The smartest system to publish Reels and close DMs.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[1rem] leading-[1.6] text-[#1E293B]">
            Run it in the browser when you want calm visual control, or plug
            your AI agents straight into the same engine over CLI and MCP.
          </p>
          <a
            href="#pricing"
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[var(--color-accent-solid)] px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[var(--color-accent-hover)] active:scale-[0.98]"
          >
            Start your 7-day trial
          </a>
        </div>
      </div>
    </section>
  );
}
