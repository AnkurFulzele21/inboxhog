"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  CalendarCheck,
  Cpu,
  EnvelopeSimple,
  Export,
  FilmReel,
  PlugsConnected,
  ShareNetwork,
  ShieldCheck,
  SquaresFour,
  TerminalWindow,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const PERSONAS = [
  {
    icon: FilmReel,
    role: "Creators & Coaches",
    title: "Turn every Reel into emails, followers & booked calls.",
    points: [
      { icon: CalendarCheck, text: "Visual Reel calendar in your local timezone" },
      { icon: UserPlus, text: "Follow-to-unlock DM buttons & instant links" },
      { icon: EnvelopeSimple, text: "Automatic email & hot-lead capture" },
    ],
  },
  {
    icon: UsersThree,
    role: "AI-First Marketers & Agencies",
    title: "Scale up to 25 Instagram accounts on one flat bill.",
    points: [
      { icon: SquaresFour, text: "Instant multi-account switching & team roles" },
      { icon: ShieldCheck, text: "Brand-trained AI Closer with approved links" },
      { icon: Export, text: "Clean CSV, JSON & CRM lead exports" },
    ],
  },
  {
    icon: Cpu,
    role: "Builders & Automation Teams",
    title: "Operate Instagram directly from your AI agents & workflows.",
    points: [
      { icon: PlugsConnected, text: "Connect Claude & ChatGPT directly to Instagram" },
      { icon: TerminalWindow, text: "Automate Reels & DMs from your terminal or scripts" },
      { icon: ShareNetwork, text: "Instant lead sync to n8n, Make & Zapier" },
    ],
  },
] as const;

export function WhoIsItForSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="who-its-for"
      className="relative overflow-x-clip border-y border-[#E4ECFA] bg-[#F4F8FF]/55 px-4 py-16 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            Built for how you work
          </p>
          <h2 className="font-display mt-2.5 text-[2.05rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            Who is InboxHog{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              for?
            </span>
          </h2>
          <p className="mt-3 text-[1rem] leading-[1.6] text-[#525866]">
            One clean workspace for solo creators, growing agencies, and AI-agent teams running Instagram on autopilot.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PERSONAS.map((persona, idx) => {
            const Icon = persona.icon;
            return (
              <motion.article
                key={persona.role}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.5,
                  delay: idx * 0.06,
                  ease: EDITORIAL_EASE,
                }}
                className="flex flex-col rounded-[26px] border border-[#E4ECFA] bg-white p-7 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                  <Icon className="h-5.5 w-5.5" weight="duotone" />
                </span>
                <p className="mt-5 font-sans text-xs font-semibold tracking-wide text-[#1D4ED8]">
                  {persona.role}
                </p>
                <h3 className="font-display mt-2 text-[1.35rem] font-semibold leading-[1.2] tracking-[-0.025em] text-[#0B0D12]">
                  {persona.title}
                </h3>
                <ul className="mt-5 flex-1 space-y-3 border-t border-[#F1F5F9] pt-5 text-sm text-[#475569]">
                  {persona.points.map((pt) => {
                    const PointIcon = pt.icon;
                    return (
                      <li key={pt.text} className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                          <PointIcon className="h-3.5 w-3.5" weight="duotone" />
                        </span>
                        <span className="pt-0.5 leading-snug">{pt.text}</span>
                      </li>
                    );
                  })}
                </ul>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
