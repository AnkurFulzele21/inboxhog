"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Editorial line-art "Thinking Hog" vector mascot styled to match
 * InboxHog's `/oauth/authorize` bouncer Hog (#0B0D12 strokes, pure white fill,
 * Monid Cobalt #1D4ED8 pill snout & accents). Layered Rive-style motion reacts
 * playfully whenever a visitor opens a new FAQ item or taps the mascot.
 */
export function ThinkingHogMascot({
  activeIndex,
}: {
  activeIndex: number | null;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [ahaPulse, setAhaPulse] = useState(false);
  const [bounceTick, setBounceTick] = useState(0);

  useEffect(() => {
    if (activeIndex === null) return;
    setAhaPulse(true);
    const t = window.setTimeout(() => setAhaPulse(false), 1600);
    return () => window.clearTimeout(t);
  }, [activeIndex]);

  const handleTap = () => {
    setBounceTick((t) => t + 1);
    setAhaPulse(true);
    window.setTimeout(() => setAhaPulse(false), 1400);
  };

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      aria-label="InboxHog thinking mascot — tap for a quick thought"
      whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
      className="group relative flex w-56 cursor-pointer flex-col items-center rounded-3xl bg-transparent p-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] xl:w-64"
    >
      <motion.svg
        key={bounceTick}
        viewBox="0 0 260 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full select-none overflow-visible"
        initial={prefersReducedMotion || bounceTick === 0 ? false : { y: 0, scale: 0.98 }}
        animate={
          prefersReducedMotion || bounceTick === 0
            ? { y: 0, scale: 1 }
            : { y: [0, -10, 0], scale: [0.98, 1.03, 1] }
        }
        transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
      >
        {/* Ground shadow ellipse */}
        <motion.ellipse
          cx="116"
          cy="257"
          rx="58"
          ry="9"
          fill="#DBEAFE"
          animate={
            prefersReducedMotion
              ? undefined
              : { rx: [58, 53, 58], opacity: [0.9, 0.65, 0.9] }
          }
          transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Ambient floating cobalt sparkles matching OAuth art */}
        <motion.circle
          cx="28"
          cy="148"
          r="3.2"
          fill="#93C5FD"
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -6, 0], opacity: [0.6, 1, 0.6] }
          }
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.circle
          cx="228"
          cy="126"
          r="2.8"
          fill="#60A5FA"
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -5, 0], opacity: [0.5, 1, 0.5] }
          }
          transition={{
            duration: 2.8,
            delay: 0.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.path
          d="M36 92V102M31 97H41"
          stroke="#1D4ED8"
          strokeWidth="2"
          strokeLinecap="round"
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [0.85, 1.15, 0.85], opacity: [0.45, 1, 0.45] }
          }
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "36px 97px" }}
        />

        {/* ── Thought Bubble Dots (trailing up from head) ── */}
        <motion.circle
          cx="154"
          cy="94"
          r="4.2"
          fill="#EFF6FF"
          stroke="#0B0D12"
          strokeWidth="2"
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -3, 0], scale: [1, 1.12, 1] }
          }
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "154px 94px" }}
        />
        <motion.circle
          cx="170"
          cy="78"
          r="6.2"
          fill="#EFF6FF"
          stroke="#0B0D12"
          strokeWidth="2.1"
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -4, 0], scale: [1, 1.1, 1] }
          }
          transition={{
            duration: 2.6,
            delay: 0.25,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ transformOrigin: "170px 78px" }}
        />

        {/* ── Floating Thought Bubble with "?" / Aha Lightbulb ── */}
        <motion.g
          animate={
            prefersReducedMotion ? undefined : { y: [0, -5, 0], rotate: [-1, 1.5, -1] }
          }
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "205px 46px" }}
        >
          <path
            d="M174 56C166 56 160 49.5 162 41C163.5 34.5 169 30.5 175.5 31C179 21 189 15 201 16C212 17 220 24 222 33C231 34 238 41 236 50C234.5 57.5 227 62 218.5 62H183C179 62 176.5 59.5 174 56Z"
            fill="#FFFFFF"
            stroke="#0B0D12"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M181 56H219C224 56 228 53 229.5 48.5"
            stroke="#DBEAFE"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          <AnimatePresence mode="wait" initial={false}>
            {ahaPulse ? (
              <motion.g
                key="aha-bulb"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                style={{ transformOrigin: "199px 40px" }}
              >
                {/* Cobalt Lightbulb */}
                <path
                  d="M199 27C193.5 27 189.5 31 189.5 36C189.5 39.2 191.2 41.6 193.5 43.4C194.4 44.1 195 45.2 195 46.4V47.5H203V46.4C203 45.2 203.6 44.1 204.5 43.4C206.8 41.6 208.5 39.2 208.5 36C208.5 31 204.5 27 199 27Z"
                  fill="#EFF6FF"
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M195.5 51H202.5"
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {/* Crisp cobalt rays */}
                <path
                  d="M199 21V23.2M183.5 35.5H185.7M212.3 35.5H214.5M188.5 26L190 27.5M209.5 26L208 27.5"
                  stroke="#1D4ED8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </motion.g>
            ) : (
              <motion.g
                key="question-mark"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                style={{ transformOrigin: "199px 40px" }}
              >
                <path
                  d="M192.5 33.5C192.5 29.4 195.4 26.8 199.3 26.8C203.2 26.8 206 29.2 206 32.6C206 35.8 203.7 37.3 201.3 38.6C199.8 39.4 199.2 40.4 199.2 42.3V43.2"
                  stroke="#1D4ED8"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <circle cx="199.2" cy="49.5" r="2.2" fill="#1D4ED8" />
              </motion.g>
            )}
          </AnimatePresence>
        </motion.g>

        {/* ── Breathing Character Group ── */}
        <motion.g
          animate={prefersReducedMotion ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Legs & Shoes */}
          <rect
            x="92"
            y="206"
            width="21"
            height="42"
            rx="8"
            fill="#1E293B"
            stroke="#0B0D12"
            strokeWidth="2.4"
          />
          <rect
            x="119"
            y="206"
            width="21"
            height="42"
            rx="8"
            fill="#1E293B"
            stroke="#0B0D12"
            strokeWidth="2.4"
          />
          <ellipse
            cx="98"
            cy="251"
            rx="16"
            ry="6.5"
            fill="#0B0D12"
          />
          <ellipse
            cx="134"
            cy="251"
            rx="16"
            ry="6.5"
            fill="#0B0D12"
          />

          {/* Left Arm holding FAQ Notebook */}
          <g>
            <path
              d="M84 157C67 162 59 178 65 196C68 204 78 204 83 196L87 180"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Crisp FAQ Notebook */}
            <g transform="rotate(-12 62 194)">
              <rect
                x="44"
                y="174"
                width="34"
                height="44"
                rx="6"
                fill="#FFFFFF"
                stroke="#0B0D12"
                strokeWidth="2.3"
              />
              <rect
                x="53"
                y="170"
                width="16"
                height="7"
                rx="3"
                fill="#1D4ED8"
                stroke="#0B0D12"
                strokeWidth="1.8"
              />
              <path
                d="M52 187H70M52 194H68M52 201H63"
                stroke="#93C5FD"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="66" cy="208" r="4.5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            </g>
            {/* Left paw gripping notebook */}
            <circle
              cx="74"
              cy="196"
              r="7.5"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.3"
            />
          </g>

          {/* Torso — crisp white button-up shirt / jacket matching OAuth hog */}
          <path
            d="M84 150C84 140 92 135 102 135H130C140 135 148 140 148 150V203C148 209 143 213 137 213H95C89 213 84 209 84 203V150Z"
            fill="#FFFFFF"
            stroke="#0B0D12"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Subtle collar V + Cobalt tie / badge */}
          <path
            d="M104 136L116 154L128 136"
            stroke="#0B0D12"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="116" cy="167" r="2.2" fill="#0B0D12" />
          <circle cx="116" cy="182" r="2.2" fill="#0B0D12" />
          <circle cx="116" cy="197" r="2.2" fill="#0B0D12" />
          {/* Pocket mark in Monid Cobalt */}
          <rect
            x="128"
            y="162"
            width="12"
            height="10"
            rx="2.5"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="1.8"
          />

          {/* ── Head Group (gentle thoughtful tilt) ── */}
          <motion.g
            animate={
              prefersReducedMotion
                ? undefined
                : { rotate: [-2.8, 3.2, -2.8] }
            }
            transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "116px 136px" }}
          >
            {/* Left Ear */}
            <motion.path
              d="M84 85L74 62L98 73"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                prefersReducedMotion
                  ? undefined
                  : ahaPulse
                    ? { rotate: [-4, 6, 0] }
                    : { rotate: [0, -3, 0] }
              }
              transition={{ duration: ahaPulse ? 0.45 : 3.8, repeat: ahaPulse ? 0 : Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "90px 80px" }}
            />
            <path d="M84 80L79 69L92 75" fill="#DBEAFE" />

            {/* Right Ear */}
            <motion.path
              d="M148 85L158 62L134 73"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                prefersReducedMotion
                  ? undefined
                  : ahaPulse
                    ? { rotate: [4, -6, 0] }
                    : { rotate: [0, 3, 0] }
              }
              transition={{
                duration: ahaPulse ? 0.45 : 3.8,
                delay: ahaPulse ? 0.05 : 0.4,
                repeat: ahaPulse ? 0 : Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: "142px 80px" }}
            />
            <path d="M148 80L153 69L140 75" fill="#DBEAFE" />

            {/* Rounded Editorial Hog Head */}
            <path
              d="M78 106C78 83 94 69 116 69C138 69 154 83 154 106V113C154 131 139 144 116 144C93 144 78 131 78 113V106Z"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.6"
            />

            {/* Expressive Eyebrows (one raised thoughtfully!) */}
            <motion.path
              d="M95 92C98 89.5 103 89.5 106 91.5"
              stroke="#0B0D12"
              strokeWidth="2.1"
              strokeLinecap="round"
              animate={prefersReducedMotion ? undefined : { y: [0, -1, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.path
              d="M126 89.5C129.5 86.8 135 87 138 89.8"
              stroke="#0B0D12"
              strokeWidth="2.1"
              strokeLinecap="round"
              animate={
                prefersReducedMotion
                  ? undefined
                  : ahaPulse
                    ? { y: -3 }
                    : { y: [0, -2.5, 0] }
              }
              transition={{ duration: ahaPulse ? 0.3 : 3.4, repeat: ahaPulse ? 0 : Infinity, ease: "easeInOut" }}
            />

            {/* Blinking Eyes looking gently up-right toward thought bubble */}
            <motion.g
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      scaleY: [1, 1, 1, 0.08, 1, 1],
                      x: [0, 1.5, 1.5, 0, -0.5, 0],
                    }
              }
              transition={{
                duration: 4.8,
                times: [0, 0.42, 0.48, 0.51, 0.55, 1],
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: "116px 101px" }}
            >
              <circle cx="101" cy="101" r="3.6" fill="#0B0D12" />
              <circle cx="102.3" cy="99.6" r="1.2" fill="#FFFFFF" />
              <circle cx="131" cy="101" r="3.6" fill="#0B0D12" />
              <circle cx="132.3" cy="99.6" r="1.2" fill="#FFFFFF" />
            </motion.g>

            {/* Subtle soft cheek tints */}
            <ellipse cx="90" cy="113" rx="6" ry="3.5" fill="#EFF6FF" />
            <ellipse cx="142" cy="113" rx="6" ry="3.5" fill="#EFF6FF" />

            {/* Signature Monid Cobalt Pill Snout (exact brand icon DNA) */}
            <rect
              x="98"
              y="108"
              width="36"
              height="22"
              rx="11"
              fill="#1D4ED8"
              stroke="#0B0D12"
              strokeWidth="2.2"
            />
            <ellipse cx="109.5" cy="119" rx="3.4" ry="4.4" fill="#FFFFFF" />
            <ellipse cx="122.5" cy="119" rx="3.4" ry="4.4" fill="#FFFFFF" />

            {/* Thoughtful slight smile / hmm curve */}
            <path
              d="M111 135.5C114 137.5 119 136.5 122 134"
              stroke="#0B0D12"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </motion.g>

          {/* ── Right Thinking Arm & Chin-Scratching Paw ── */}
          <motion.g
            animate={
              prefersReducedMotion ? undefined : { rotate: [-3, 5, -3] }
            }
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "148px 168px" }}
          >
            <path
              d="M144 156C162 158 168 175 157 183C150 188 139 178 139 162"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M156 177C154 161 144 148 134 140"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M161 174C159 156 148 144 137 137"
              stroke="#0B0D12"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M148 178C146 164 139 152 130 144"
              stroke="#0B0D12"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Chin-tapping rounded paw */}
            <ellipse
              cx="131"
              cy="141"
              rx="8.5"
              ry="7"
              transform="rotate(-24 131 141)"
              fill="#FFFFFF"
              stroke="#0B0D12"
              strokeWidth="2.3"
            />
          </motion.g>
        </motion.g>
      </motion.svg>

      <span className="mt-1 text-[11px] font-medium text-[#64748B] transition-colors group-hover:text-[#1D4ED8]">
        {ahaPulse ? "Got the answer!" : "Tap a question — I know it all"}
      </span>
    </motion.button>
  );
}
