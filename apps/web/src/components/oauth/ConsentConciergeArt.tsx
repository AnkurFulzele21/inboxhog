/**
 * Bespoke editorial fine-ink + cobalt concierge illustration for the OAuth 2.1
 * MCP consent page (`/oauth/authorize`). Crisp vector linework at any DPI,
 * zero external asset latency.
 */
export function ConsentConciergeArt() {
  return (
    <svg
      viewBox="0 0 600 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="InboxHog concierge welcoming your AI agent through an open doorway"
      className="h-auto w-full max-w-[540px] select-none"
    >
      {/* Subtle architectural floor plane */}
      <path
        d="M44 330H556"
        stroke="#E4E7EC"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse cx="176" cy="330" rx="84" ry="8" fill="#F5F6F8" />
      <ellipse cx="348" cy="330" rx="52" ry="6" fill="#F5F6F8" />

      {/* Open modern doorway (left-center) */}
      <g>
        {/* Outer frame */}
        <path
          d="M114 330V96C114 89.373 119.373 84 126 84H226C232.627 84 238 89.373 238 96V330"
          fill="#FAFAFB"
          stroke="#0B0D12"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Interior hallway depth */}
        <path
          d="M132 330V104H220V330"
          fill="#F5F6F8"
          stroke="#344054"
          strokeWidth="1.5"
        />
        <path
          d="M132 104L162 126V312L132 330"
          fill="#FFFFFF"
          stroke="#D0D5DD"
          strokeWidth="1.2"
        />
        <path
          d="M220 104L190 126V312L220 330"
          fill="#EFF6FF"
          stroke="#BFDBFE"
          strokeWidth="1.2"
        />
        {/* Hallway inner ceiling light */}
        <path
          d="M162 126H190L198 104H154L162 126Z"
          fill="#EFF6FF"
          stroke="#93C5FD"
          strokeWidth="1"
        />
        {/* Open door leaf swinging inward-left */}
        <path
          d="M132 104L176 116V318L132 330V104Z"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Door panel detail */}
        <path
          d="M142 132L166 139V216L142 214V132Z"
          stroke="#D0D5DD"
          strokeWidth="1.2"
        />
        <path
          d="M142 232L166 232V304L142 308V232Z"
          stroke="#D0D5DD"
          strokeWidth="1.2"
        />
        {/* Door handle */}
        <circle cx="168" cy="222" r="3" fill="#0B0D12" />

        {/* Overhead sconce */}
        <path
          d="M162 72C162 64.268 168.268 58 176 58C183.732 58 190 64.268 190 72H162Z"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="1.8"
        />
        <path
          d="M150 82L164 72M202 82L188 72M176 80V74"
          stroke="#1D4ED8"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.5"
        />
      </g>

      {/* Velvet rope stanchions with electric cobalt rope */}
      <g>
        {/* Left stanchion */}
        <rect x="82" y="238" width="8" height="92" rx="4" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />
        <ellipse cx="86" cy="330" rx="18" ry="4.5" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />
        <circle cx="86" cy="236" r="7" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />

        {/* Right stanchion */}
        <rect x="252" y="238" width="8" height="92" rx="4" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />
        <ellipse cx="256" cy="330" rx="18" ry="4.5" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />
        <circle cx="256" cy="236" r="7" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="1.8" />

        {/* Draped cobalt velvet rope */}
        <path
          d="M93 242C126 306 216 306 249 242"
          stroke="#1D4ED8"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M93 242C126 306 216 306 249 242"
          stroke="#3B82F6"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Brass/ink clasp tips */}
        <circle cx="94" cy="242" r="3.5" fill="#0B0D12" />
        <circle cx="248" cy="242" r="3.5" fill="#0B0D12" />
      </g>

      {/* Friendly InboxHog geometric hog concierge */}
      <g>
        {/* Legs */}
        <rect x="322" y="274" width="22" height="52" rx="10" fill="#344054" stroke="#0B0D12" strokeWidth="2" />
        <rect x="352" y="274" width="22" height="52" rx="10" fill="#344054" stroke="#0B0D12" strokeWidth="2" />
        <ellipse cx="333" cy="328" rx="14" ry="5.5" fill="#0B0D12" />
        <ellipse cx="363" cy="328" rx="14" ry="5.5" fill="#0B0D12" />

        {/* Welcoming left arm gesturing toward the open doorway */}
        <path
          d="M312 198C294 214 274 216 254 208"
          stroke="#0B0D12"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M312 198C294 214 274 216 254 208"
          stroke="#FFFFFF"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Open welcoming hand */}
        <path
          d="M254 208C246 204 238 202 234 205C232 207 236 211 241 212L236 214C236 217 244 219 253 215"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crisp collared shirt torso */}
        <path
          d="M308 192C308 179.85 317.85 170 330 170H366C378.15 170 388 179.85 388 192V268C388 273.523 383.523 278 378 278H318C312.477 278 308 273.523 308 268V192Z"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="2.2"
        />
        {/* Shirt collar & cobalt button accent */}
        <path
          d="M332 172L348 190L364 172"
          stroke="#0B0D12"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M348 190V276"
          stroke="#E4E7EC"
          strokeWidth="1.5"
        />
        <circle cx="348" cy="204" r="2.5" fill="#1D4ED8" />
        <circle cx="348" cy="222" r="2" fill="#98A2B3" />
        <circle cx="348" cy="240" r="2" fill="#98A2B3" />
        {/* Belt */}
        <rect x="308" y="266" width="80" height="10" rx="3" fill="#0B0D12" />
        <rect x="342" y="268" width="12" height="6" rx="1.5" fill="#FFFFFF" />

        {/* Right arm holding clipboard */}
        <path
          d="M386 198C400 218 398 238 380 248"
          stroke="#0B0D12"
          strokeWidth="17"
          strokeLinecap="round"
        />
        <path
          d="M386 198C400 218 398 238 380 248"
          stroke="#FFFFFF"
          strokeWidth="13"
          strokeLinecap="round"
        />
        {/* Minimalist checklist clipboard */}
        <g transform="translate(352,208) rotate(8)">
          <rect
            x="0"
            y="6"
            width="44"
            height="58"
            rx="6"
            fill="#FFFFFF"
            stroke="#0B0D12"
            strokeWidth="2"
          />
          <rect x="13" y="1" width="18" height="10" rx="3" fill="#1D4ED8" stroke="#0B0D12" strokeWidth="1.5" />
          <path d="M10 24H34" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M10 34H30" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M10 44H26" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="48" r="5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
          <path d="M29.8 48L31.4 49.6L34.5 46.5" stroke="#1D4ED8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* Cute InboxHog geometric hog head */}
        <g transform="translate(348,128)">
          {/* Pointed ears */}
          <path d="M-32 -18L-44 -48L-12 -32" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M32 -18L44 -48L12 -32" fill="#FFFFFF" stroke="#0B0D12" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M-30 -24L-37 -40L-19 -31" fill="#EFF6FF" />
          <path d="M30 -24L37 -40L19 -31" fill="#EFF6FF" />
          {/* Rounded head silhouette */}
          <rect
            x="-44"
            y="-36"
            width="88"
            height="74"
            rx="34"
            fill="#FFFFFF"
            stroke="#0B0D12"
            strokeWidth="2.4"
          />
          {/* Calm friendly eyes */}
          <circle cx="-18" cy="-8" r="3.8" fill="#0B0D12" />
          <circle cx="18" cy="-8" r="3.8" fill="#0B0D12" />
          {/* Subtle blush highlights in pale cobalt */}
          <ellipse cx="-26" cy="4" rx="5" ry="2.8" fill="#DBEAFE" />
          <ellipse cx="26" cy="4" rx="5" ry="2.8" fill="#DBEAFE" />
          {/* Signature cobalt snout pill */}
          <rect x="-20" y="6" width="40" height="22" rx="11" fill="#1D4ED8" />
          <circle cx="-7.5" cy="17" r="3.8" fill="#FFFFFF" />
          <circle cx="7.5" cy="17" r="3.8" fill="#FFFFFF" />
        </g>
      </g>

      {/* Right floating DM / agent emblem with cobalt motion pedestal */}
      <g transform="translate(490, 210)">
        {/* Pedestal ellipse */}
        <ellipse cx="0" cy="64" rx="44" ry="12" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
        <ellipse cx="0" cy="64" rx="28" ry="6.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />

        {/* Subtle vertical connection ticks */}
        <path
          d="M-18 48V38M0 52V34M18 48V40"
          stroke="#1D4ED8"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Floating chat / paper-plane card */}
        <rect
          x="-42"
          y="-34"
          width="84"
          height="62"
          rx="18"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="2.2"
        />
        <path
          d="M-16 26L-26 38L-4 28"
          fill="#FFFFFF"
          stroke="#0B0D12"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M-14 25H-4" stroke="#FFFFFF" strokeWidth="3" />

        {/* Crisp paper plane icon */}
        <path
          d="M20 -16L-22 1L-4 7L2 20L20 -16Z"
          fill="#EFF6FF"
          stroke="#1D4ED8"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M20 -16L-4 7"
          stroke="#1D4ED8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Sparkle motion arcs */}
        <path
          d="M-54 -40C-46 -48 -36 -50 -28 -50"
          stroke="#93C5FD"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M46 -42C54 -34 58 -24 58 -16"
          stroke="#1D4ED8"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.65"
        />
        <circle cx="48" cy="-52" r="3" fill="#1D4ED8" />
        <circle cx="-54" cy="14" r="2.5" fill="#BFDBFE" />
        <circle cx="56" cy="24" r="2.2" fill="#93C5FD" />
      </g>
    </svg>
  );
}
