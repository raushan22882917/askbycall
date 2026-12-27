// The characters of the landing page, drawn for AskByCall: a desk phone, a speech bubble, a calendar and a bell, with the small things that calls are about.

const RED = "#ff4a1c", DARK = "#15191e", BLUE = "#4aa8ff", GREEN = "#1fc36a", YELLOW = "#ffc233", SAND = "#ece7df", CREAM = "#fff6ec";
const limb = { fill: "none", stroke: DARK, strokeWidth: 9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const Face = ({ x, y, size = 1, asleep }: { x: number; y: number; size?: number; asleep?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    {asleep ? <path d="M-24 0q7 8 14 0M10 0q7 8 14 0" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" /> : <g className="blink"><ellipse cx="-16" rx="5.5" ry="8.5" fill={DARK} /><ellipse cx="16" rx="5.5" ry="8.5" fill={DARK} /></g>}
    <path d="M-9 17q9 9 18 0" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
  </g>
);

const Phone = ({ x, y, size = 1, asleep }: { x: number; y: number; size?: number; asleep?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <g className="bob">
      {asleep
        ? <path d="M-84 34q-42 14-22 44 14 14 34 6M84 34q42 14 22 44-14 14-34 6M-44 92q-34 26 6 30h76q40-4 6-30" {...limb} />
        : <path d="M-84 26q-34 4-44-28M86 22q36-2 44 30M-34 90l-10 44h-22M36 90l22 36 20-8" {...limb} />}
      <path d="M-66-62h132q14 0 18 14l22 122q4 26-24 26H-82q-28 0-24-26l22-122q4-14 18-14z" fill={RED} />
      <path d="M-122-92q0-34 34-34H88q34 0 34 34v16q0 16-16 16H78q-16 0-16-16v-8H-62v8q0 16-16 16h-28q-16 0-16-16z" fill="#d93208" />
      <circle cy="22" r="54" fill={CREAM} />
      <Face x={0} y={14} asleep={asleep} />
    </g>
  </g>
);

const Bubble = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <g className="bob late">
      <path d="M-78 8q-32 6-34-24M78-2q34-8 32-38M-22 58l-6 40h-20M24 58l8 40h20" {...limb} />
      <path d="M-50-72H50q40 0 40 40V22q0 40-40 40H6l-34 30V62h-22q-40 0-40-40v-54q0-40 40-40z" fill={BLUE} />
      <Face x={0} y={-12} />
    </g>
  </g>
);

const Calendar = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size}) rotate(-6)`}>
    <g className="bob">
      <path d="M-62 14q-30 10-22 34M62 10q30-2 32-28M-24 64l-4 34h-18M24 64l6 34h18" {...limb} />
      <rect x="-66" y="-66" width="132" height="134" rx="26" fill={GREEN} />
      <path d="M-66-28v-12q0-26 26-26h80q26 0 26 26v12z" fill="#12934d" />
      <path d="M-32-78v22M32-78v22" stroke={DARK} strokeWidth="9" strokeLinecap="round" />
      <Face x={0} y={10} />
    </g>
  </g>
);

const Bell = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size}) rotate(8)`}>
    <g className="bob late">
      <path d="M-58 26q-26-4-32-28M58 26q26-4 32-28M-18 72l-4 28h-16M18 72l4 28h16" {...limb} />
      <circle cy="66" r="15" fill="#d99400" />
      <path d="M0-74q50 0 52 58 1 36 18 54 8 18-12 18H-58q-20 0-12-18 17-18 18-54 2-58 52-58z" fill={YELLOW} />
      <circle cy="-76" r="11" fill="#d99400" />
      <Face x={0} y={-6} />
    </g>
  </g>
);

const Rupee = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size}) rotate(-12)`}><circle cx="5" cy="3" r="27" fill="#d99400" /><circle r="27" fill={YELLOW} /><path d="M-10-13h20M-10-4h20M-10-13h5c14 0 14 18 0 18h-5L6 16" fill="none" stroke="#8a5a00" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></g>
);
const Tick = ({ x, y, color = GREEN, size = 1 }: { x: number; y: number; color?: string; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}><circle r="25" fill={color} /><path d="M-10 1l7 7 13-15" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
);
const Clock = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><circle r="29" fill={SAND} /><path d="M0-14V1l10 7" fill="none" stroke={DARK} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /></g>;
const Parcel = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y}) rotate(9)`}><rect x="-29" y="-25" width="58" height="50" rx="9" fill="#e0a86a" /><path d="M-8-25H8v20l-8-6-8 6z" fill="#b87d40" /></g>;
const Words = ({ x, y, color }: { x: number; y: number; color: string }) => <g transform={`translate(${x} ${y})`}><path d="M-32-18h64q14 0 14 14v8q0 14-14 14h-46l-14 13V18q-18 0-18-14v-8q0-14 14-14z" fill={color} /><path d="M-18 0h.1M0 0h.1M18 0h.1" stroke="#fff" strokeWidth="9" strokeLinecap="round" /></g>;
const Star = ({ x, y, size = 1, color = YELLOW }: { x: number; y: number; size?: number; color?: string }) => <path transform={`translate(${x} ${y}) scale(${size})`} d="M0-14Q3-3 14 0 3 3 0 14-3 3-14 0-3-3 0-14z" fill={color} />;
const Dot = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => <circle cx={x} cy={y} r={r} fill={color} />;
const Waves = ({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) => <path transform={`translate(${x} ${y}) rotate(${turn})`} d="M0-9a13 13 0 0 1 0 18M10-20a28 28 0 0 1 0 40" fill="none" stroke={BLUE} strokeWidth="7" strokeLinecap="round" />;

/** The two halves around the first headline. */
export const FriendsLeft = () => (
  <svg viewBox="0 0 440 480" className="friends" aria-hidden="true">
    <Dot x={84} y={60} r={22} color={GREEN} /><Rupee x={190} y={56} /><Star x={258} y={104} /><Waves x={326} y={166} turn={-20} /><Clock x={332} y={70} />
    <Phone x={176} y={232} size={1.08} />
    <Parcel x={352} y={282} /><Star x={398} y={222} size={0.7} color={BLUE} /><Words x={74} y={416} color={BLUE} /><Star x={30} y={356} color={RED} size={0.8} /><Rupee x={318} y={392} size={0.8} /><Dot x={236} y={436} r={15} color={RED} /><Star x={152} y={452} size={0.8} />
  </svg>
);
export const FriendsRight = () => (
  <svg viewBox="0 0 440 480" className="friends" aria-hidden="true">
    <Star x={60} y={92} color={RED} size={0.9} /><Tick x={130} y={54} /><Words x={356} y={62} color={GREEN} /><Star x={250} y={40} />
    <Bubble x={286} y={168} size={1.04} />
    <Calendar x={122} y={222} size={0.9} />
    <Dot x={48} y={330} r={13} color={BLUE} /><Rupee x={410} y={262} size={0.85} />
    <Bell x={266} y={366} size={0.92} />
    <Clock x={118} y={398} /><Star x={384} y={350} color={BLUE} /><Dot x={396} y={424} r={20} color={RED} /><Star x={182} y={452} size={0.8} />
  </svg>
);
export const PhoneAtRest = () => (
  <svg viewBox="0 0 440 420" className="friends" aria-hidden="true">
    <ellipse cx="220" cy="372" rx="150" ry="16" fill={SAND} />
    <Tick x={44} y={78} color={BLUE} /><Star x={128} y={48} /><Star x={372} y={220} color={BLUE} size={0.8} />
    <g transform="translate(402 62)"><path d="M0-32q16 12 32 12 2 40-32 56-34-16-32-56 16 0 32-12z" fill={GREEN} /><path d="M-10 0l7 7 13-14" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
    <Phone x={220} y={228} size={1.12} asleep />
  </svg>
);
export const FriendsTogether = () => (
  <svg viewBox="0 0 560 300" className="friends" aria-hidden="true">
    <ellipse cx="280" cy="276" rx="250" ry="14" fill={SAND} />
    <Phone x={128} y={150} size={0.86} /><Bubble x={330} y={182} size={0.84} /><Calendar x={470} y={196} size={0.72} />
    <Rupee x={246} y={62} size={0.8} /><Star x={296} y={36} /><Tick x={424} y={76} size={0.8} /><Star x={520} y={86} color={BLUE} size={0.8} />
  </svg>
);
