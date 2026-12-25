"""Draws the artwork of the first screens from the owner's design. Run: python3 art/draw.py [first letters of names] (needs Playwright and Chrome)."""
import pathlib, sys
from playwright.sync_api import sync_playwright

OUT = pathlib.Path(__file__).parent.parent / "assets"

def blob(points):
    """A smooth closed line through the points."""
    n, d = len(points), f"M{points[0][0]} {points[0][1]}"
    for i in range(n):
        a, b, c, e = (points[(i + k) % n] for k in (-1, 0, 1, 2))
        d += f"C{b[0]+(c[0]-a[0])/6:.1f} {b[1]+(c[1]-a[1])/6:.1f} {c[0]-(e[0]-b[0])/6:.1f} {c[1]-(e[1]-b[1])/6:.1f} {c[0]} {c[1]}"
    return d + "Z"

TOP = blob([(800,58),(945,95),(1045,200),(1120,350),(1190,540),(1232,720),(1165,950),(970,1115),(790,1222),(640,1264),(500,1218),(390,1110),(328,960),(308,800),(285,590),(298,370),(430,220),(610,115)])
WIDE = blob([(120,700),(150,860),(240,990),(360,1070),(510,1120),(700,1143),(900,1138),(1080,1080),(1240,960),(1340,825),(1394,650),(1355,490),(1240,370),(1110,308),(900,212),(700,190),(480,262),(290,390),(195,500),(138,600)])
LOW = blob([(1250,600),(1262,780),(1230,970),(1140,1130),(1000,1235),(840,1276),(690,1250),(560,1170),(430,1020),(345,800),(400,500),(700,250),(1000,280),(1180,420)])
RING = blob([(640,180),(800,210),(960,275),(1120,365),(1215,475),(1250,620),(1215,790),(1130,960),(1000,1090),(830,1140),(660,1110),(500,1010),(370,870),(290,690),(268,530),(310,370),(400,260),(510,200)])
CORE = blob([(760,240),(900,262),(1050,315),(1170,410),(1238,540),(1246,650),(1205,820),(1110,980),(980,1092),(830,1133),(650,1095),(480,970),(375,830),(340,660),(370,500),(460,360),(590,270)])
PHONE = "M650 457C680 457 691 474 702 492L722 528C732 548 728 571 714 586L695 606C686 616 687 626 693 638C716 682 760 730 800 746C815 751 826 748 835 738L850 722C866 706 889 704 906 716L950 746C976 763 982 790 968 813C950 843 920 862 880 862C830 862 740 810 670 735C610 670 574 595 574 550C574 503 612 457 650 457Z"

EMBLEM = f"""<svg viewBox="0 0 1480 1480" width="600" height="600"><defs>
<radialGradient id="core" gradientUnits="userSpaceOnUse" cx="960" cy="660" r="720"><stop offset="0" stop-color="#0054e6"/><stop offset=".35" stop-color="#0c66f2"/><stop offset=".68" stop-color="#3b94fd"/><stop offset="1" stop-color="#8fd0ff"/></radialGradient>
<linearGradient id="ring" gradientUnits="userSpaceOnUse" x1="330" y1="290" x2="1100" y2="1100"><stop offset="0" stop-color="#9ad8ff"/><stop offset=".3" stop-color="#4fa6ff"/><stop offset=".7" stop-color="#1d74f7"/><stop offset="1" stop-color="#63b2ff"/></linearGradient>
<linearGradient id="top" gradientUnits="userSpaceOnUse" x1="640" y1="70" x2="560" y2="1260"><stop offset="0" stop-color="#8fcaff" stop-opacity=".92"/><stop offset=".35" stop-color="#2f80f7" stop-opacity=".9"/><stop offset=".78" stop-color="#1a69f5" stop-opacity=".92"/><stop offset="1" stop-color="#8cc4fd" stop-opacity=".85"/></linearGradient>
<linearGradient id="wide" gradientUnits="userSpaceOnUse" x1="120" y1="640" x2="1394" y2="640"><stop offset="0" stop-color="#a5d2fe" stop-opacity=".9"/><stop offset=".2" stop-color="#5b9dfa" stop-opacity=".85"/><stop offset=".78" stop-color="#4394fb" stop-opacity=".8"/><stop offset="1" stop-color="#c3e0fe" stop-opacity=".85"/></linearGradient>
<linearGradient id="low" gradientUnits="userSpaceOnUse" x1="700" y1="800" x2="860" y2="1276"><stop offset="0" stop-color="#5ea9fc" stop-opacity=".6"/><stop offset="1" stop-color="#cfe4fe" stop-opacity=".8"/></linearGradient>
<linearGradient id="edge" gradientUnits="userSpaceOnUse" x1="300" y1="200" x2="1150" y2="1100"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e4f2ff" stop-opacity=".9"/><stop offset="1" stop-color="#d3eaff" stop-opacity=".85"/></linearGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="62"/></filter></defs>
<g transform="translate(-17 60)"><ellipse cx="740" cy="1020" rx="480" ry="250" fill="#6fa8fb" opacity=".42" filter="url(#blur)"/>
<path d="{LOW}" fill="url(#low)" stroke="#fff" stroke-opacity=".7" stroke-width="7"/><path d="{WIDE}" fill="url(#wide)" stroke="#fff" stroke-opacity=".55" stroke-width="5"/>
<path d="{TOP}" fill="url(#top)" stroke="#bfe0ff" stroke-opacity=".5" stroke-width="5"/>
<path d="{RING}" fill="url(#ring)" stroke="url(#edge)" stroke-width="11"/><path d="{CORE}" fill="url(#core)" stroke="#a9dbff" stroke-opacity=".55" stroke-width="9"/><path d="{PHONE}" fill="#fff"/></g></svg>"""

WAVES = """<svg viewBox="0 0 773 300" width="1290" height="500" preserveAspectRatio="none"><defs>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe3fd" stop-opacity=".95"/><stop offset="1" stop-color="#e6f0fe" stop-opacity="0"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9cffd"/><stop offset="1" stop-color="#e2eefe" stop-opacity="0"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bddafd"/><stop offset=".75" stop-color="#e6f0fe" stop-opacity=".7"/><stop offset="1" stop-color="#eef5fe" stop-opacity="0"/></linearGradient>
<linearGradient id="d" gradientUnits="userSpaceOnUse" x1="773" y1="20" x2="640" y2="270"><stop offset="0" stop-color="#b9d8fd"/><stop offset=".45" stop-color="#a8cefd" stop-opacity=".85"/><stop offset="1" stop-color="#eaf3fe" stop-opacity="0"/></linearGradient></defs>
<path d="M0 46C120 50 205 105 330 162C400 194 470 235 560 290H0Z" fill="url(#a)"/><path d="M0 170C95 108 210 108 330 162C400 194 470 235 560 290H0Z" fill="url(#b)"/>
<path d="M95 230C190 188 260 200 330 162C440 102 545 46 650 46C700 46 740 58 773 68V290H60Z" fill="url(#c)"/><path d="M95 230C190 188 260 200 330 162" fill="none" stroke="#fff" stroke-width="2.5" opacity=".9"/>
<path d="M773 0C690 50 620 160 420 200C560 215 660 240 773 290Z" fill="url(#d)"/><path d="M773 0C690 50 620 160 420 200" fill="none" stroke="#fff" stroke-width="1.5" opacity=".5"/></svg>"""

BACK = """<svg viewBox="0 0 390 844" width="780" height="1688"><defs>
<radialGradient id="l" cx="0" cy=".26" r=".55"><stop offset="0" stop-color="#cfe4fe"/><stop offset="1" stop-color="#cfe4fe" stop-opacity="0"/></radialGradient>
<radialGradient id="r" cx="1" cy="0" r=".7"><stop offset="0" stop-color="#bcd9fc"/><stop offset="1" stop-color="#cfe4fe" stop-opacity="0"/></radialGradient>
<linearGradient id="s" gradientUnits="userSpaceOnUse" x1="390" y1="90" x2="280" y2="400"><stop offset="0" stop-color="#cfe3fd" stop-opacity=".9"/><stop offset="1" stop-color="#e8f2fe" stop-opacity="0"/></linearGradient>
<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="20" y1="260" x2="90" y2="480"><stop offset="0" stop-color="#d9e9fe" stop-opacity=".9"/><stop offset="1" stop-color="#eef5fe" stop-opacity="0"/></linearGradient></defs>
<rect width="390" height="844" fill="#f7faff"/><rect width="390" height="844" fill="url(#l)"/><rect width="390" height="844" fill="url(#r)"/>
<path d="M390 74C330 98 295 150 262 180C225 215 250 420 390 480Z" fill="url(#s)"/><path d="M0 292C35 262 70 244 130 236C190 230 150 430 0 480Z" fill="url(#t)"/></svg>"""

TRANSLATE = '<path d="M1.5 5h12M7.5 2.5V5M11.5 5C10.5 9.2 6.8 12.6 2.4 14M4 8.2C5.6 11 8 12.8 10.4 13.7M12.2 21.5L17 10.5L21.8 21.5M13.7 18.2H20.3"/>'
SHADES = """<defs><linearGradient id="k" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#4aa3ff"/><stop offset="1" stop-color="#0f5be6"/></linearGradient>
<linearGradient id="p" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#e2edfe"/><stop offset="1" stop-color="#cfe1fc"/></linearGradient>
<linearGradient id="q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3d2fb"/><stop offset="1" stop-color="#cde1fc"/></linearGradient>
<filter id="f" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="7" stdDeviation="8" flood-color="#6f9fe8" flood-opacity=".32"/></filter></defs>"""
def step(body): return f'<svg viewBox="0 0 270 215" width="540" height="430">{SHADES}{body}</svg>'
def rays(x, y): return f'<g transform="translate({x} {y})" stroke="#2a86f7" stroke-width="5.5" stroke-linecap="round"><path d="M4 17L8.500 3M17 21L31 7M22 31.500L38 30.500"/></g>'

def icon(body): return f'<svg viewBox="0 0 24 24" width="144" height="144" fill="none" stroke="#1d65e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
ART = {
    "emblem": EMBLEM, "waves": WAVES, "welcome-back": BACK,
    "icon-translate": icon('<path d="M1.5 5h12M7.5 2.5V5M11.5 5C10.5 9.2 6.8 12.6 2.4 14M4 8.2C5.6 11 8 12.8 10.4 13.7"/><path d="M12.2 21.5L17 10.5L21.8 21.5M13.7 18.2H20.3"/>'),
    "icon-script": icon('<rect x="3.5" y="4" width="17" height="18.5" rx="2.2"/><path d="M8.5 6.2V4.2C8.5 3.6 9 3.2 9.6 3.2H10C10.2 2.1 11 1.5 12 1.5S13.8 2.1 14 3.2H14.4C15 3.2 15.5 3.6 15.5 4.2V6.2Z" fill="#d5e6fb"/><path d="M7 11.4L8.2 12.6L10.2 10.2M13 11.5H17M7 17L8.2 18.2L10.2 15.8M13 17.1H17"/>'),
    "icon-practice": icon('<rect x="8.3" y="1.5" width="7.4" height="13" rx="3.7"/><path d="M4.5 11.2C4.5 15.4 7.8 18.4 12 18.4S19.5 15.4 19.5 11.2M12 18.4V22M9 22.3H15"/>'),
    "step-tell": step(f'<path d="{blob([(12,140),(24,82),(72,46),(118,40),(160,18),(215,14),(252,42),(262,95),(250,150),(205,182),(140,186),(85,202),(38,190)])}" fill="url(#p)"/><path d="M138 26H222A14 14 0 0 1 236 40V74A14 14 0 0 1 222 88H152L139 99V88A14 14 0 0 1 124 74V40A14 14 0 0 1 138 26Z" fill="url(#q)"/><path d="M149 54H213" stroke="#e6f0fe" stroke-width="6" stroke-linecap="round"/><ellipse cx="195" cy="138" rx="57" ry="46" fill="#f8fbff"/><path d="M159 135V141M168 130V146M177 125V151M186 131V145M195 118V158M204 129V147M213 131V145M222 127V149M231 135V141" stroke="#8abaf8" stroke-width="5" stroke-linecap="round"/><rect x="80" y="81" width="40" height="66" rx="20" fill="url(#k)"/><path d="M71 124C71 149 84 163 100 163S129 149 129 124M100 163V176M84 177H116" fill="none" stroke="#0f56dc" stroke-width="7" stroke-linecap="round"/>'),
    "step-script": step(f'<path d="{blob([(8,150),(26,104),(40,52),(78,28),(130,22),(172,14),(214,40),(236,100),(226,166),(160,186),(70,188),(26,184)])}" fill="url(#p)"/><rect x="57" y="34" width="146" height="124" rx="16" fill="#fdfeff" filter="url(#f)"/><path d="M85 64H176M85 93H156M85 122H134" stroke="#a9ccfa" stroke-width="9" stroke-linecap="round"/><circle cx="205" cy="128" r="40" fill="url(#k)"/><g transform="translate(181 104) scale(2)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{TRANSLATE}</g>{rays(212, 8)}'),
    "step-call": step(f'<path d="{blob([(10,140),(28,84),(72,46),(116,30),(168,22),(206,56),(214,110),(212,166),(160,188),(80,190),(28,178)])}" fill="url(#p)"/><circle cx="118" cy="98" r="61" fill="#f9fcff" filter="url(#f)"/><path d="{PHONE}" transform="translate(-12.500 -12.500) scale(.168)" fill="#2bb8bd"/><circle cx="208" cy="142" r="28" fill="url(#k)"/><path d="M196 143L204 151L221 133" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>{rays(186, 18)}'),
    "steps-waves": """<svg viewBox="0 0 820 190" width="1290" height="300" preserveAspectRatio="none"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cbdffc"/><stop offset="1" stop-color="#e9f2fe" stop-opacity="0"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5d3fc" stop-opacity=".9"/><stop offset="1" stop-color="#e4eefe" stop-opacity="0"/></linearGradient></defs><path d="M0 20C130 12 220 108 350 108C450 108 530 36 620 36C700 36 760 75 820 100V190H0Z" fill="url(#a)"/><path d="M490 140C640 110 710 16 820 22V190C700 190 590 175 490 140Z" fill="url(#b)"/></svg>""",
    "steps-underline": '<svg viewBox="0 0 310 16" width="930" height="48"><defs><linearGradient id="u"><stop offset="0" stop-color="#4f9cfa" stop-opacity=".55"/><stop offset=".45" stop-color="#4f9cfa"/><stop offset="1" stop-color="#a9cffd" stop-opacity=".25"/></linearGradient></defs><path d="M1 9C45 1 95 1 132 11C180 1 250 0 309 4C250 4 182 7 135 14.500C131 15 129 14.500 126 13C95 5 45 5 1 9Z" fill="url(#u)"/></svg>',
    "icon-google": '<svg viewBox="0 0 48 48" width="144" height="144"><path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>',
    "icon-phone": f'<svg viewBox="560 443 430 433" width="144" height="144"><path d="{PHONE}" fill="#1d65e5"/></svg>',
    "icon-mail": icon('<rect x="1.500" y="3.500" width="21" height="17" rx="3.200"/><path d="M6 8.500L12 13.300L18 8.500"/>'),
    "icon-back": icon('<path d="M21 12H3.500M10.500 5L3.500 12L10.500 19"/>').replace("#1d65e5", "#14213d"),
    "icon-arrow": '<svg viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12H20.5M13.5 5L20.5 12L13.5 19"/></svg>',
    "marks": '<svg viewBox="0 0 62 60" width="186" height="180" fill="#2a86f7"><path d="M8.5 3.5C9.5 0 15 .8 14.6 5L9 31C8 34.5 3.5 33.5 3.8 30Z"/><path d="M39 16.5C42.5 14 46.5 18.5 44 21.5L26.5 41.5C23.5 44.5 19.5 41.5 21.5 38Z"/><path d="M54 41C58 39.5 60.5 44.5 57 46.8L38.5 55.5C35 57 32.5 53 35.8 50.8Z"/></svg>',
    "underline": '<svg viewBox="0 0 184 20" width="552" height="60"><defs><linearGradient id="u"><stop offset="0" stop-color="#4f9cfa"/><stop offset="1" stop-color="#8dbffc"/></linearGradient></defs><path d="M3 12.5C40 3.500 110 -3 181.500 12C184 13 183 16 180.500 15.300C115 3 55 8 4.500 18.200C0 18.800 -1 13.800 3 12.500Z" fill="url(#u)"/></svg>',
}

# The home screen.
def robot(more, x=0): return f"""<svg viewBox="0 0 200 140" width="800" height="560"><defs>
<radialGradient id="h" cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f3f7ff"/><stop offset="1" stop-color="#b4cdf7"/></radialGradient>
<linearGradient id="v" x1=".1" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#1b3f9c"/><stop offset=".45" stop-color="#0a1d5c"/><stop offset="1" stop-color="#071340"/></linearGradient>
<linearGradient id="e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6aa8ff"/><stop offset="1" stop-color="#1c55d6"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<linearGradient id="c" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#3fa0ff"/><stop offset="1" stop-color="#0f58e2"/></linearGradient>
<filter id="f" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#3f6fc8" flood-opacity=".28"/></filter></defs>
<path d="M28 140C30 118 46 108 76 108S122 118 124 140Z" fill="url(#b)"/><path d="M56 104C66 112 88 112 98 104L95 112C86 117 68 117 59 112Z" fill="#2f6fe6"/>
<g filter="url(#f)"><path d="M77 6C113 6 134 28 134 58S112 108 76 108S20 90 20 58S42 6 77 6Z" fill="url(#h)"/></g>
<path d="M18 56C16 24 44 4 74 5" fill="none" stroke="#d5e4fd" stroke-width="4" stroke-linecap="round"/><rect x="10" y="46" width="19" height="37" rx="9.5" fill="url(#e)"/><rect x="10" y="50" width="8" height="29" rx="4" fill="#1a4fc9" opacity=".55"/>
<path d="M84 26C112 25 126 33 126 54S114 84 86 86S46 78 46 57S58 27 84 26Z" fill="url(#v)"/><path d="M58 42C64 34 76 31 90 31" fill="none" stroke="#7fb0ff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>
<g fill="none" stroke="#4fe3f5" stroke-width="4.500" stroke-linecap="round"><path d="M64 60C67 53 75 53 78 60M97 57C100 50 108 50 111 57"/><path d="M83 69C86 73 92 73 95 68" stroke-width="3"/></g><path d="M80 97H92" stroke="#7ea6ee" stroke-width="3" stroke-linecap="round"/>{more}</svg>"""

ART |= {
    "robot-in": robot(f'<circle cx="164" cy="82" r="29" fill="#fff" opacity=".6"/><g filter="url(#f)"><circle cx="164" cy="82" r="22" fill="url(#c)"/></g><path d="{PHONE}" transform="translate(125.250 49) scale(.05)" fill="#fff"/>'),
    "robot-out": robot('<path d="M126 138C130 120 138 112 146 106L166 116C164 126 158 134 154 138Z" fill="#fff" opacity=".75"/><g transform="rotate(20 156 88)"><rect x="142" y="62" width="29" height="54" rx="8" fill="#fff" opacity=".85"/><rect x="146" y="66" width="21" height="46" rx="5.500" fill="url(#c)"/><rect x="149" y="70" width="15" height="34" rx="2.500" fill="#0c2a7d"/><circle cx="156.500" cy="108" r="1.700" fill="#fff"/></g><g fill="none" stroke="#2f7bf5" stroke-width="4" stroke-linecap="round"><path d="M160 42C168 39 178 44 181 52M156 29C172 22 190 32 194 48"/></g>'),
    "home-wave": """<svg viewBox="0 0 400 130" width="1200" height="390"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe1fd"/><stop offset="1" stop-color="#e6eefe" stop-opacity="0"/></linearGradient></defs>
<path d="M120 60C190 78 250 38 300 20C340 6 370 6 400 12V130H60Z" fill="url(#a)"/><g fill="none" stroke="#7fb0f7" stroke-width="2.200" stroke-linecap="round"><path d="M318 48C324 42 327 54 332 46S338 44 341 50M344 38V58M348.500 30V66M353 36V60M357.500 26V70M362 32V64M366.500 38V58M370 50C374 40 377 54 382 46S389 50 393 46"/></g></svg>""",
    "setup-back": '''<svg viewBox="0 0 360 170" width="1080" height="510"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3dafd"/><stop offset="1" stop-color="#e6eefe" stop-opacity="0"/></linearGradient></defs>
<path d="M0 62C50 26 96 30 140 74S230 120 270 66S330 26 360 44V170H0Z" fill="url(#a)"/><g fill="none" stroke="#8db8f8" stroke-width="6" stroke-linecap="round"><path d="M18 91V93M31 84V100M44 72V112M57 60V124M70 76V108M290 78V106M303 60V124M316 70V114M329 82V102M342 91V93"/></g></svg>''',
    "setup-wave": '''<svg viewBox="0 0 400 90" width="1200" height="270"><path d="M0 34C70 6 130 18 200 44S330 40 400 12V90H0Z" fill="#dbe8fd"/><path d="M0 70C70 30 140 30 210 62S340 66 400 40V90H0Z" fill="#c3dafb"/></svg>''',
    "caller-back": '''<svg viewBox="0 0 360 170" width="1080" height="510"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe1fd"/><stop offset="1" stop-color="#e6eefe" stop-opacity="0"/></linearGradient></defs>
<path d="M0 90C44 56 84 40 128 74S216 60 262 26S340 40 360 62V170H0Z" fill="url(#a)"/><path d="M200 120C250 70 310 60 360 78V170H180Z" fill="url(#a)" opacity=".7"/></svg>''',
    "i-info": icon('<circle cx="12" cy="12" r="9.500"/><path d="M12 11v6M12 7.300h.01"/>'),
    "i-clock": icon('<circle cx="12" cy="12" r="9.500"/><path d="M12 6.500V12l3.500 2.500"/>'),
    "i-clip": icon('<path d="M8.500 4H6.500A2.500 2.500 0 0 0 4 6.500v12A2.500 2.500 0 0 0 6.500 21h11a2.500 2.500 0 0 0 2.500-2.500v-12A2.500 2.500 0 0 0 17.500 4h-2"/><rect x="8.500" y="2" width="7" height="4.500" rx="1.500"/>'),
    "i-tick": icon('<path d="M5 12.500l4.700 4.700L19 7.500" stroke-width="2.800"/>'),
    "i-ban": icon('<circle cx="12" cy="12" r="9.500"/><path d="M5.500 5.500l13 13"/>'),
    "i-minus": icon('<circle cx="12" cy="12" r="9.500"/><path d="M8 12h8"/>'),
    "i-chat": icon('<path d="M6 3h12a3.500 3.500 0 0 1 3.500 3.500v7A3.500 3.500 0 0 1 18 17h-8l-5.500 4v-4.400A3.500 3.500 0 0 1 2.500 13.500v-7A3.500 3.500 0 0 1 6 3ZM8.500 10h.01M12 10h.01M15.500 10h.01"/>'),
    "i-bolt": icon('<path d="M13.500 2.500L4 14h7l-1 7.500L20 10h-7.500Z"/>'),
    "i-note": icon('<rect x="3" y="3" width="18" height="18" rx="3.500"/><path d="M8 8.500h8M8 12.500h8M8 16.500h4.500"/>'),
    "i-bell": icon('<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10ZM10 20.300a2.300 2.300 0 0 0 4 0"/>'),
    "i-gear": icon('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500l1.500 2.300 2.600-.8.9 2.600 2.700.4-.4 2.700 2.200 1.700-1.700 2.200.8 2.600-2.600.9-.4 2.700-2.700-.4L12 21.500l-2-2.100-2.700.4-.4-2.700-2.600-.9.8-2.600L3.400 11.400l2.200-1.700-.4-2.700 2.700-.4.9-2.600 2.600.8Z"/>'),
    "i-plus": icon('<circle cx="12" cy="12" r="9.500"/><path d="M12 7.500v9M7.500 12h9"/>'),
    "i-add": icon('<path d="M12 4v16M4 12h16"/>'),
    "i-arrow": icon('<path d="M4 12h16M14 6l6 6-6 6"/>'),
    "i-chevron": icon('<path d="M9 5l7 7-7 7"/>'),
    "i-mic": icon('<rect x="8" y="2" width="8" height="13" rx="4" fill="#1d65e5"/><path d="M4.500 11.500a7.500 7.500 0 0 0 15 0M12 19v3M8.500 22h7"/>'),
    "i-script": icon('<path d="M14 2.500H7A2.500 2.500 0 0 0 4.500 5v14A2.500 2.500 0 0 0 7 21.500h10a2.500 2.500 0 0 0 2.500-2.500V8ZM14 2.500V8h5.500M8.500 12.500h7M8.500 16.500h5"/>'),
    "i-calendar": icon('<rect x="3" y="4.500" width="18" height="17" rx="3"/><path d="M8 2.300v4M16 2.300v4M3 9.500h18M8 14h3M13 17.500h3"/>'),
    "i-sparkle": icon('<path d="M9.500 6C10.500 11 12 12.500 17 14C12 15.500 10.500 17 9.500 22C8.500 17 7 15.500 2 14C7 12.500 8.500 11 9.500 6ZM18.500 2C19 4.300 19.700 5 22 5.500C19.700 6 19 6.700 18.500 9C18 6.700 17.300 6 15 5.500C17.300 5 18 4.300 18.500 2Z" fill="#1d65e5" stroke-width="1"/>'),
    "i-in": icon(f'<path d="{PHONE}" transform="translate(-19 -12.500) scale(.0358)" fill="#1d65e5" stroke="none"/><path d="M21.500 2.500l-6.500 6.500M15 3.800V9h5.200"/>'),
    "i-out": icon(f'<path d="{PHONE}" transform="translate(-19 -12.500) scale(.0358)" fill="#1d65e5" stroke="none"/><path d="M15 9l6.500-6.500M16.300 2.500h5.200v5.200"/>'),
    "i-check": icon('<circle cx="12" cy="12" r="9.500"/><path d="M7.800 12.300l3 3 5.600-6"/>'),
    "i-home": icon('<path d="M3 10.500L12 3l9 7.500V19a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2Z" fill="#1d65e5"/>'),
    "i-call": icon(f'<path d="{PHONE}" transform="translate(-26.500 -20.500) scale(.0497)" stroke-width="38"/>'),
    "i-person": icon('<circle cx="12" cy="7.500" r="4.500"/><path d="M3.500 21.500c0-4.500 3.500-7 8.500-7s8.500 2.500 8.500 7Z"/>'),
}

if sys.argv[1:]: ART = {name: svg for name, svg in ART.items() if name.startswith(tuple(sys.argv[1:]))}

with sync_playwright() as play:
    page = play.chromium.launch(channel="chrome").new_page(viewport={"width": 1400, "height": 1750})
    for name, svg in ART.items():
        page.set_content(f'<body style="margin:0;background:transparent">{svg}</body>')
        page.locator("svg").first.screenshot(path=OUT / f"{name}.png", omit_background=True)
