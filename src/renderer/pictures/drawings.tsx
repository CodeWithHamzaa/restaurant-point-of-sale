import type { ComponentType } from 'react'

/*
 * One set: every dish stands on the same line (y = 138) in a 200 x 150 space, between x = 20 and x = 180, seen from the front,
 * in flat colour with one lighter and one darker tone and no outlines.
 */
const BUN = '#e2a04a'
const BUN_LIGHT = '#f0bf73'
const BUN_DARK = '#c17d2d'
const MEAT = '#74412a'
const MEAT_DARK = '#54291a'
const LEAF = '#76b34a'
const LEAF_DARK = '#528c33'
const CHEESE = '#ffc53a'
const RED = '#d64a31'
const RED_DARK = '#b1351f'
const CREAM = '#fff4da'
const CRUST = '#d88936'
const CRUST_LIGHT = '#edb062'
const CRUST_DARK = '#b0641e'
const POTATO = '#f7cf5e'
const POTATO_DARK = '#e0ab33'

const SEEDS = [
  [72, 34, -24], [92, 22, 12], [114, 24, -10], [132, 36, 28], [84, 44, 8], [108, 42, -20], [54, 46, -40], [148, 50, 38],
] as const

/** `y` is where the bun sits on the filling. */
function BunTop({ y, seeds = false }: { y: number; seeds?: boolean }) {
  return (
    <g transform={`translate(0 ${y - 66})`}>
      <path d="M36 58C36 26 64 6 100 6s64 20 64 52c0 6-4 9-10 9H46c-6 0-10-3-10-9z" fill={BUN} />
      <path d="M38 50c6-24 30-38 60-38 14 0 26 3 36 8-12-2-22-3-32-2-32 1-54 14-64 32z" fill={BUN_LIGHT} />
      <path d="M36 58c0 6 4 9 10 9h108c6 0 10-3 10-9 0-2 0-4-.3-6-4 5-9 7-16 7H52c-7 0-12-2-15.7-7-.3 2-.3 4-.3 6z" fill={BUN_DARK} />
      {seeds && SEEDS.map(([x, cy, turn]) => <ellipse key={x} cx={x} cy={cy} rx="4.6" ry="2.5" fill={CREAM} transform={`rotate(${turn} ${x} ${cy})`} />)}
    </g>
  )
}

function BunBottom({ y }: { y: number }) {
  const h = 138 - y
  return (
    <>
      <path d={`M40 ${y}h120v${h - 16}c0 10-8 16-18 16H58c-10 0-18-6-18-16z`} fill={BUN} />
      <path d={`M40 ${y}h120v5H40z`} fill={BUN_LIGHT} />
      <path d={`M42 ${138 - 12}c3 8 9 12 16 12h84c7 0 13-4 16-12-5 4-10 5-16 5H58c-6 0-11-1-16-5z`} fill={BUN_DARK} />
    </>
  )
}

function Patty({ y }: { y: number }) {
  return (
    <>
      <rect x="35" y={y} width="130" height="17" rx="8.5" fill={MEAT} />
      <path d={`M36 ${y + 10}c1 5 4 7 8 7h112c4 0 7-2 8-7-3 2-6 3-10 3H46c-4 0-7-1-10-3z`} fill={MEAT_DARK} />
      <path d={`M54 ${y + 5}h8M84 ${y + 6}h6M112 ${y + 5}h9M140 ${y + 6}h6`} stroke={MEAT_DARK} strokeWidth="3" strokeLinecap="round" />
    </>
  )
}

function Lettuce({ y }: { y: number }) {
  return (
    <>
      <path d={`M30 ${y + 2}c0-4 4-5 8-5h124c4 0 8 1 8 5 0 7-7 11-12 7-5 8-14 8-19 1-5 8-15 8-20 0-5 8-15 8-20 0-5 8-15 8-20 0-5 8-15 8-20 0-5 7-14 7-18-1-5 4-11 0-11-7z`} fill={LEAF} />
      <path d={`M36 ${y + 1}h128`} stroke={LEAF_DARK} strokeWidth="3" strokeLinecap="round" />
    </>
  )
}

/** A slice whose corners hang over the patty below. */
function Cheese({ y }: { y: number }) {
  return <path d={`M38 ${y}h124l-10 5-14 1-16 14-17-13-22-1-15 9-13-9-9-1z`} fill={CHEESE} />
}

function Tomato({ y }: { y: number }) {
  return (
    <>
      <rect x="44" y={y} width="52" height="8" rx="4" fill={RED} />
      <rect x="102" y={y} width="54" height="8" rx="4" fill={RED} />
      <path d={`M50 ${y + 6}h40M108 ${y + 6}h42`} stroke={RED_DARK} strokeWidth="2.5" strokeLinecap="round" />
    </>
  )
}

/** Two patties, two slices of cheese, everything. */
const SpecialBurger = () => (
  <>
    <BunBottom y={117} />
    <Patty y={101} />
    <Cheese y={99} />
    <Tomato y={91} />
    <Patty y={76} />
    <Cheese y={74} />
    <Lettuce y={68} />
    <BunTop y={67} seeds />
  </>
)

/** The egg hangs over the patty, with its yolk in front of the bun. */
const EggBurger = () => (
  <>
    <BunBottom y={115} />
    <Patty y={99} />
    <g transform="rotate(-4 100 80)">
      <BunTop y={82} />
    </g>
    <path
      d="M24 90c0-7 7-10 15-9h122c9-1 16 3 15 10-1 6-7 8-13 7-2 9-13 12-18 4-6 5-13 4-16-1-7 7-17 7-22 0-5 14-20 14-24 0-6 6-16 5-20-2-7 6-15 4-17-2-9 4-22 1-22-7z"
      fill="#fffdf6"
      stroke="#d8d2bf"
      strokeWidth="2.5"
    />
    <path d="M84 88c0-15 12-24 27-24s27 9 27 24c0 4-3 6-7 6H91c-4 0-7-2-7-6z" fill="#ffab17" />
    <path d="M93 81c3-7 9-10 16-10" fill="none" stroke="#ffdc94" strokeWidth="5" strokeLinecap="round" />
  </>
)

const PlainBurger = () => (
  <>
    <BunBottom y={112} />
    <Patty y={96} />
    <path d="M42 90h116c4 0 6 3 5 6h-22c-1 7-10 7-11 0H70c-1 9-12 9-13 0H37c-1-3 1-6 5-6z" fill={RED} />
    <BunTop y={92} />
  </>
)

/** A crisp fillet, larger than its bun. */
const Zinger = () => (
  <>
    <BunBottom y={115} />
    <Lettuce y={108} />
    <path d="M22 96c-3-8 4-12 9-12 2-7 10-8 15-5 5-6 13-6 18-1 6-5 14-5 19 0 6-5 14-5 19 0 6-5 14-5 19 0 5-5 13-5 18 1 6-4 14-2 16 5 7-1 13 4 11 11 3 7-2 13-9 12-4 6-12 6-17 2-6 5-14 5-19 0-6 5-14 5-19 0-6 5-14 5-19 0-6 5-14 5-19 0-6 4-14 4-18-1-8 2-13-1-14-6-6 1-10-1-10-6z" fill={CRUST} />
    <path d="M36 88c4-3 8-3 11 0M66 84c4-3 9-3 12 1M100 86c4-4 9-3 12 0M134 84c4-3 9-2 11 2M160 92c3-2 6-1 8 1" fill="none" stroke={CRUST_LIGHT} strokeWidth="4" strokeLinecap="round" />
    <path d="M32 101c4 3 8 3 11-1M56 100c4 4 10 4 13 0M88 102c4 3 9 3 12-1M120 101c4 3 9 3 12 0M150 103c4 3 8 2 11-1" fill="none" stroke={CRUST_DARK} strokeWidth="4" strokeLinecap="round" />
    <path d="M44 75h112c5 0 7 4 5 7-4 4-10 2-12-1-1 10-13 11-15 1H92c-1 13-15 13-16 0H58c-3 6-17 5-18-2 0-3 1-5 4-5z" fill={CREAM} />
    <BunTop y={76} seeds />
  </>
)

/** A paratha roll, half wrapped in paper. */
const Roll = () => (
  <g transform="translate(5 2) rotate(-26 100 84) translate(4 3) scale(0.96)">
    <rect x="70" y="58" width="112" height="50" rx="25" fill={BUN_LIGHT} />
    <path d="M72 96c10 8 20 12 32 12h54c10 0 19-6 23-15-8 5-16 6-25 6H98c-10 0-18-1-26-3z" fill={BUN} />
    <path d="M118 68h9M136 78h7M124 90h10M146 66h6" stroke={BUN_DARK} strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="168" cy="83" rx="17" ry="25" fill={BUN_DARK} />
    <ellipse cx="169" cy="83" rx="13" ry="20" fill={CREAM} />
    <path d="M161 74c3-8 12-9 15-2 4 7 5 15 1 22-4 6-12 5-15-2-3-6-4-12-1-18z" fill={MEAT} />
    <path d="M162 80c5-5 10-4 14 0M162 92c5-4 10-4 13-1" fill="none" stroke={LEAF} strokeWidth="5" strokeLinecap="round" />
    <circle cx="169" cy="73" r="4.5" fill={RED} />
    <path d="M22 66c12-8 26-12 40-12h44l-6 10 8 10-8 10 8 10-8 10 6 8H60c-14 0-26-3-38-10l-12 4 3-18-5-18z" fill="#fff" />
    <path d="M22 66c12-8 26-12 40-12h44l-6 10 8 10-8 10 8 10-8 10 6 8H60c-14 0-26-3-38-10l-12 4 3-18-5-18z" fill="none" stroke="#d3d6d6" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M44 58l-8 50M66 55l-8 56M88 55l-8 57" stroke={RED} strokeWidth="5" opacity="0.85" />
  </g>
)

function Drumstick({ base, light, dark }: { base: string; light: string; dark: string }) {
  return (
    <g transform="rotate(38 76 90)">
      <rect x="68" y="102" width="16" height="40" rx="7" fill={CREAM} />
      <circle cx="69" cy="142" r="9" fill={CREAM} />
      <circle cx="83" cy="142" r="9" fill={CREAM} />
      <path d="M70 149c4 0 6-2 7-4 2 2 4 4 7 4" fill="none" stroke="#e0cd9c" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M76 24c10-4 20 1 23 9 9 2 13 11 10 19 6 7 4 17-3 21 0 9-6 15-13 16-1 9-5 17-9 22-4 5-12 5-16 0-5-6-9-13-10-22-8-1-14-7-14-16-7-5-8-14-3-21-3-9 2-17 11-19 4-8 14-12 24-9z"
        fill={base}
      />
      <path d="M62 38c4-6 11-8 18-6M54 60c1-4 3-7 6-9M84 48c5 1 8 4 9 8" fill="none" stroke={light} strokeWidth="6" strokeLinecap="round" />
      <path d="M96 72c-1 5-4 9-8 10M70 76c4 2 8 2 11 0M74 96c2 2 5 2 7 0" fill="none" stroke={dark} strokeWidth="5" strokeLinecap="round" />
    </g>
  )
}

/** Pressure fried chicken: two crossed drumsticks. */
const Broast = () => (
  <>
    <g transform="translate(204 0) scale(-1 1)">
      <Drumstick base={CRUST_DARK} light={CRUST} dark="#8c4c13" />
    </g>
    <g transform="translate(-4 2)">
      <Drumstick base={CRUST} light={CRUST_LIGHT} dark={CRUST_DARK} />
    </g>
  </>
)

const FRIES = [
  [58, 34, -14], [72, 20, -8], [85, 28, -4], [97, 14, 2], [110, 24, 3], [122, 16, 8], [130, 30, 9], [66, 42, -6], [92, 38, -2], [116, 40, 5], [79, 44, 5], [104, 44, -5], [124, 46, 4],
] as const

const Chips = () => (
  <>
    {FRIES.map(([x, y, turn], i) => (
      <g key={x} transform={`rotate(${turn} ${x + 6} 110)`}>
        <rect x={x} y={y} width="13" height="86" rx="2.5" fill={i > 6 ? POTATO : POTATO_DARK} />
        <rect x={x + 1.5} y={y + 1.5} width="5" height="82" rx="2" fill={i > 6 ? '#fde39a' : POTATO} />
      </g>
    ))}
    <path d="M48 64c14 16 32 23 52 23s38-7 52-23l-12 68c-1 4-4 6-8 6H68c-4 0-7-2-8-6z" fill={RED} />
    <path d="M152 64l-12 68c-1 4-4 6-8 6h-16c12-14 20-34 22-62 5-3 10-7 14-12z" fill={RED_DARK} />
    <path d="M106 94l-22 20h13l-4 16 23-21h-13z" fill="#fff" />
  </>
)

const ColdDrink = () => (
  <>
    <path d="M112 50L128 8h20" fill="none" stroke={RED} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M62 30h76l-9 101c-.5 4-3 7-8 7H79c-5 0-7.5-3-8-7z" fill="#dfe8ea" />
    <path d="M65.5 48h69l-7.3 81c-.3 3-2 5-5 5H78c-3 0-4.7-2-5-5z" fill="#4b2015" />
    <path d="M65.5 48h69l-.7 8h-67.6z" fill="#8a4a2b" />
    <rect x="76" y="50" width="22" height="22" rx="4" fill="#fff" opacity="0.45" transform="rotate(-14 87 61)" />
    <rect x="101" y="58" width="22" height="22" rx="4" fill="#fff" opacity="0.35" transform="rotate(16 112 69)" />
    <rect x="80" y="78" width="19" height="19" rx="4" fill="#fff" opacity="0.25" transform="rotate(10 89 87)" />
    <path d="M73 60l5 62" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
    <circle cx="108" cy="100" r="3" fill="#fff" opacity="0.4" />
    <circle cx="96" cy="114" r="2.5" fill="#fff" opacity="0.4" />
    <circle cx="114" cy="118" r="2" fill="#fff" opacity="0.4" />
    <rect x="58" y="26" width="84" height="8" rx="4" fill="#f4f8f9" />
    <rect x="58" y="31" width="84" height="3" rx="1.5" fill="#c3d0d3" />
  </>
)

export const PaperBag = () => (
  <>
    <path d="M56 34l9 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 9 6v92c0 4-3 6-6 6H62c-3 0-6-2-6-6z" fill="#cfa36c" />
    <path d="M124 40l11-6 9 6v92c0 4-3 6-6 6h-14z" fill="#b2854e" />
    <path d="M56 52h88" stroke="#b2854e" strokeWidth="3" />
    <circle cx="90" cy="92" r="19" fill={CREAM} />
  </>
)

/** By item id. An item the owner adds later gets the paper bag until it has a photo. */
export const DRAWINGS: Readonly<Record<string, ComponentType>> = {
  'special-burger': SpecialBurger,
  'egg-burger': EggBurger,
  'plain-burger': PlainBurger,
  zinger: Zinger,
  roll: Roll,
  broast: Broast,
  chips: Chips,
  'cold-drink': ColdDrink,
}
