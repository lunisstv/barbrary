/**
 * Every bottle is a drawing in a 120 x 320 box that stands on y = 312.
 * The outline is a list of [half width, y, corner radius] from the neck down and gets mirrored,
 * so a new bottle needs a few numbers and always fits the rest of the shelf.
 */
type Point = [half: number, y: number, radius?: number];
type Bottle = {
    body: Point[] | string;
    /** Where the drink starts. */
    level?: number;
    /** Coloured glass. Clear glass shows the drink. */
    glass?: string;
    /** Flat front with sharp edges instead of a round one. */
    square?: boolean;
    /** Anything on top of the glass. */
    parts: string;
    /** Free label area [half width, y, height], used for the name on the large drawing. */
    label?: [number, number, number];
};

const PAPER = "#f4efe3";
const INK = "#22262a";
const GOLD = "#c39a45";
const CORK = "#b98a58";
const STEEL = "#aeb6bb";

const box = (half: number, y: number, height: number, fill: string, radius = 1.5, extra = "") =>
    `<rect x="${60 - half}" y="${y}" width="${half * 2}" height="${height}" rx="${radius}" fill="${fill}" ${extra}/>`;
/** Caps, foils and labels get the same light as the glass. */
const solid = (half: number, y: number, height: number, fill: string, radius = 1.5) =>
    box(half, y, height, fill, radius) + box(half, y, height, "url(#light)", radius, 'stroke="var(--rim)" stroke-width=".8"');
const lines = (y: number, color: string, ...halves: number[]) => halves.map((half, at) => box(half, y + at * 7, 2.6, color, 1)).join("");
const paper = (half: number, y: number, height: number, color = PAPER, ink = "var(--liquid)") =>
    solid(half, y, height, color) + box(half, y + 5, 2, ink, 0) + box(half, y + height - 7, 2, ink, 0);
const crown = (y: number, color: string) => solid(12, y, 10, color, 3);

function outline(points: Point[], inset = 0) {
    const right = points.map(([half, y, radius = 0], at) => ({ x: 60 + half - inset, y: at === points.length - 1 ? y - inset : y, radius }));
    const all = [...right, ...right.map((point) => ({ ...point, x: 120 - point.x })).reverse()];
    const toward = (from: { x: number; y: number }, to: { x: number; y: number }, distance: number) => {
        const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const share = Math.min(distance / length, 0.5);
        return `${+(from.x + (to.x - from.x) * share).toFixed(1)} ${+(from.y + (to.y - from.y) * share).toFixed(1)}`;
    };
    return `M${all.map((point, at) => `${toward(point, all.at(at - 1)!, point.radius)}Q${point.x} ${point.y} ${toward(point, all[(at + 1) % all.length], point.radius)}`).join("L")}Z`;
}

const cylinder = (neck: number, top: number, shoulder: number, half: number, radius: number, foot = 8): Point[] => [
    [neck, top],
    [neck, shoulder, radius * 0.6],
    [half, shoulder + 26, radius],
    [half, 312, foot],
];

const walker = (label: string): Bottle => ({
    body: cylinder(11, 34, 84, 32, 9, 3),
    level: 92,
    square: true,
    parts: `${solid(12.5, 14, 32, label)}<path d="M28 192L92 168V222L28 246Z" fill="${label}"/><path d="M28 197L92 173M28 241L92 217" stroke="${GOLD}" stroke-width="2"/><g transform="rotate(-20 60 207)">${lines(197, GOLD, 20, 24, 14)}</g>`,
});
const sparkling = (foil: string): Bottle => ({
    body: [[9, 26], [11, 74], [15, 110, 40], [37, 178, 60], [37, 312, 8]],
    level: 118,
    glass: "#33503a",
    parts: `<path d="M50 18H70L72 84L76 116Q60 126 44 116L48 84Z" fill="${foil}"/><path d="M50 18H70L72 84L76 116Q60 126 44 116L48 84Z" fill="url(#light)"/>${solid(12, 14, 18, foil, 5)}${paper(33, 204, 64, PAPER, foil)}`,
    label: [31, 213, 46],
});

/** One bottle for every kind of ingredient. */
export const STANDARD = {
    gin: { body: cylinder(13, 56, 98, 40, 26, 12), level: 122, parts: solid(11, 32, 26, CORK, 3) + solid(16, 54, 9, INK, 2) + paper(33, 168, 92), label: [31, 177, 74] },
    vodka: { body: cylinder(12, 34, 104, 31, 20, 5), level: 120, parts: solid(13.5, 12, 42, STEEL) + box(13.5, 46, 1.5, "#0003", 0) + paper(26, 176, 84, "#ffffff", "#8a959c"), label: [24, 185, 66] },
    whiskey: { body: cylinder(12, 48, 90, 38, 14, 6), level: 112, square: true, parts: solid(14, 22, 30, INK, 2) + solid(12, 60, 14, PAPER, 0) + paper(34, 158, 112), label: [32, 167, 94] },
    rum: { body: [[12, 40], [12, 50, 4], [17, 64, 8], [17, 84, 8], [12, 98, 8], [37, 142, 30], [37, 312, 10]], level: 116, parts: solid(13.5, 18, 26, "#6b4524", 2) + paper(37, 178, 80), label: [32, 187, 62] },
    agave: { body: [[13, 88], [13, 126, 10], [40, 152, 26], [45, 312, 18]], level: 150, parts: `<circle cx="60" cy="70" r="17" fill="${CORK}"/><circle cx="60" cy="70" r="17" fill="url(#light)"/>${solid(15, 86, 7, INK, 2)}${paper(28, 198, 66)}`, label: [26, 207, 48] },
    brandy: { body: [[11, 46], [11, 122, 40], [47, 226, 60], [42, 312, 26]], level: 146, parts: solid(13, 20, 30, "#5b1f22", 3) + solid(14, 50, 5, GOLD) + paper(31, 206, 62), label: [29, 215, 44] },
    schnapps: { body: [[11, 34], [11, 104, 40], [29, 178, 60], [29, 312, 7]], level: 116, parts: solid(12.5, 14, 28, STEEL) + paper(27, 196, 80, "#ffffff"), label: [25, 205, 62] },
    amaro: { body: cylinder(12, 38, 96, 36, 32, 8), level: 112, parts: solid(13.5, 16, 28, GOLD) + solid(12.5, 62, 20, PAPER, 0) + box(12.5, 70, 4, "var(--liquid)", 0) + paper(34, 158, 34) + paper(34, 198, 84), label: [32, 207, 66] },
    liqueur: { body: [[10, 34], [10, 110, 20], [25, 146, 26], [38, 288, 30], [33, 312, 10]], level: 126, parts: solid(12, 14, 26, INK, 3) + paper(25, 202, 62), label: [23, 211, 44] },
    cream: { body: cylinder(14, 74, 114, 40, 38, 16), level: 122, parts: solid(16, 50, 30, GOLD) + paper(37, 186, 76), label: [34, 195, 58] },
    fortified: { body: cylinder(11, 34, 112, 33, 22, 6), level: 128, glass: "#5d7a5acc", parts: solid(12.5, 16, 48, INK) + paper(31, 172, 104), label: [29, 181, 86] },
    wine: { body: cylinder(10, 28, 116, 31, 24, 4), level: 132, glass: "#4d6b4fcc", parts: solid(11.5, 14, 62, "#5b1f22") + paper(29, 190, 76, "#ffffff", "#5b1f22"), label: [27, 199, 58] },
    sparkling: sparkling(GOLD),
    beer: { body: [[9, 104], [9, 158, 24], [26, 208, 30], [26, 312, 5]], level: 160, glass: "#8a4d17", parts: crown(96, GOLD) + paper(25, 226, 56), label: [23, 235, 38] },
    soda: { body: [[10, 122], [10, 160, 22], [27, 200, 28], [24, 246, 24], [27, 312, 6]], level: 164, parts: crown(114, "#c9453b") + paper(24, 228, 44, "#ffffff"), label: [22, 236, 28] },
    juice: { body: [[18, 116], [18, 136, 8], [34, 172, 30], [34, 312, 9]], level: 158, parts: solid(20.5, 100, 20, "#6f9a55", 3) + paper(32, 206, 66, "#ffffff"), label: [30, 215, 48] },
    milk: { body: [[19, 124], [19, 130, 3], [16, 138, 4], [16, 156, 14], [34, 198, 30], [34, 312, 10]], level: 166, parts: solid(20, 118, 9, STEEL, 3) },
    syrup: { body: cylinder(10, 78, 140, 29, 16, 5), level: 152, parts: `${solid(11.5, 62, 20, INK, 2)}<path d="M57 62V46Q57 40 63 38L74 34L75 38L66 42Q63 43 63 47V62Z" fill="${STEEL}"/>${paper(27, 192, 76)}`, label: [25, 201, 58] },
    dasher: { body: [[9, 148], [9, 182, 8], [25, 204, 18], [25, 312, 4]], level: 196, glass: "#6e4422cc", parts: solid(10, 142, 14, INK, 2) + solid(6, 128, 16, INK, 5) + paper(25, 216, 76), label: [23, 225, 58] },
    mini: { body: [[9, 176], [9, 200, 6], [21, 222, 16], [21, 312, 4]], level: 214, glass: "#4a6b3acc", parts: solid(10.5, 162, 18, GOLD, 2) + paper(20, 238, 52), label: [18, 246, 36] },
    jar: { body: [[33, 194], [33, 202, 4], [40, 214, 10], [40, 312, 14]], level: 214, parts: solid(37, 180, 18, STEEL, 3) + paper(28, 236, 48), label: [26, 244, 32] },
    bowl: {
        body: "M12 244H108C108 284 88 308 74 312H46C32 308 12 284 12 244Z",
        level: 400,
        parts: `<g fill="var(--liquid)" stroke="#0002"><circle cx="60" cy="210" r="22"/><circle cx="37" cy="226" r="21"/><circle cx="83" cy="226" r="21"/></g><g fill="url(#ball)"><circle cx="60" cy="210" r="22"/><circle cx="37" cy="226" r="21"/><circle cx="83" cy="226" r="21"/></g><path d="M10 240H110C110 284 88 308 74 312H46C32 308 10 284 10 240Z" fill="#dfe3e4"/><path d="M10 240H110C110 284 88 308 74 312H46C32 308 10 284 10 240Z" fill="url(#light)"/>`,
    },
} satisfies Record<string, Bottle>;

export type Standard = keyof typeof STANDARD;

/** Well-known bottles with their own silhouette. Drawn by hand, without logos or brand lettering. */
export const FAMOUS: Record<string, Bottle> = {
    campari: { body: cylinder(12, 38, 92, 33, 18, 4), level: 104, parts: solid(13.5, 14, 30, "#e9ecee") + solid(33, 186, 78, "#ffffff", 0) + box(33, 212, 26, "#1e2f63", 0) + lines(223, "#ffffff", 22) + lines(196, "#1e2f63", 14) + lines(248, "#c9101e", 24, 16) },
    aperol: { body: [[12, 36], [12, 96, 14], [37, 136, 40], [37, 238, 6], [34, 250, 6], [37, 312, 8]], level: 106, parts: solid(13.5, 14, 28, "#ee5a24") + solid(12.5, 58, 28, "#24377a", 0) + solid(37, 164, 66, "#fbf6ea", 0) + box(37, 164, 7, "#24377a", 0) + `<g transform="rotate(-8 60 198)">${lines(190, "#24377a", 26, 26)}</g>` + lines(214, "#ee5a24", 18, 12) },
    jagermeister: { body: cylinder(13, 46, 86, 41, 16, 7), glass: "#1d3a22", square: true, parts: solid(15, 20, 32, "#17482b", 2) + solid(34, 146, 124, "#e8dcb8", 0) + `<path d="M29 150H91V266H29Z" fill="none" stroke="#d9762b" stroke-width="3"/><circle cx="60" cy="184" r="20" fill="#d9762b"/><circle cx="60" cy="184" r="15" fill="#f0d98f"/>` + lines(222, "#1d3a22", 26, 26) + lines(244, "#a5271f", 20, 14) },
    galliano: { body: [[8, 26], [9, 90, 10], [15, 160, 20], [27, 300, 8], [27, 312, 4]], level: 60, parts: `${solid(9.5, 8, 26, GOLD)}<path d="M54 110L45 150M66 110L75 150M60 70V140" stroke="#fff6" stroke-width="1.5"/>${solid(20, 196, 58, "#e8e6df", 0)}${lines(208, "#a5271f", 15)}${lines(222, "#6c7075", 12, 15, 9)}` },
    chartreuse: { body: [[11, 40], [11, 104, 34], [36, 164, 40], [36, 312, 6]], level: 112, parts: solid(12.5, 18, 28, "#17482b") + solid(12.5, 64, 9, PAPER, 0) + solid(30, 214, 50, PAPER, 0) + lines(224, "#17482b", 22) + lines(238, "#6c7075", 25, 18) },
    "hendricks-gin": { body: [[14, 92], [14, 132, 6], [43, 152, 20], [43, 312, 14]], glass: "#16181a", parts: `${solid(12, 70, 24, "#2f2a26", 3)}${solid(17, 90, 8, "#16181a", 2)}<path d="M60 178L96 228L60 278L24 228Z" fill="${PAPER}"/><path d="M60 187L89 228L60 269L31 228Z" fill="none" stroke="#16181a" stroke-width="1.5"/>${lines(220, "#16181a", 20, 24, 14)}` },
    "bombay-sapphire": { body: cylinder(13, 42, 88, 35, 10, 5), glass: "#86c5e6", square: true, parts: solid(14.5, 18, 30, "#26477f") + solid(26, 136, 134, "#e4f1f7", 0) + `<path d="M36 138H84V268H36Z" fill="none" stroke="#26477f" stroke-width="1.5"/><ellipse cx="60" cy="172" rx="14" ry="17" fill="#26477f"/><ellipse cx="60" cy="172" rx="9" ry="12" fill="#cfe3ee"/>` + lines(204, "#26477f", 19, 19) + lines(230, "#b0302a", 13) + lines(244, "#26477f", 17, 11) },
    "tanqueray-london-dry-gin": { body: [[13, 44], [16, 62, 4], [16, 78, 4], [13, 88, 5], [19, 98, 6], [37, 146, 14], [33, 312, 12]], glass: "#1f7d4b", parts: `${solid(14, 20, 28, "#176039", 2)}${solid(25, 176, 82, "#f5f6f1", 0)}<circle cx="60" cy="150" r="11" fill="#b4232a"/><circle cx="60" cy="150" r="7" fill="none" stroke="#fff8"/>${lines(192, "#176039", 20, 20)}${lines(216, "#b4232a", 14)}${lines(232, "#6c7075", 17, 11)}` },
    "monkey-47-schwarzwald-dry-gin": { body: [[13, 128], [13, 158, 8], [38, 180, 22], [38, 312, 12]], glass: "#5b3216", parts: `${solid(11, 104, 22, CORK, 3)}${solid(16, 122, 9, STEEL, 3)}${solid(28, 204, 86, "#ebe2cd", 0)}<path d="M36 208H84V286H36Z" fill="none" stroke="#6b4a7c" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="60" cy="236" r="15" fill="none" stroke="#6b4a7c" stroke-width="2.5"/><circle cx="60" cy="236" r="8" fill="#6b4a7c"/>${lines(262, "#4b3a2a", 18, 12)}` },
    "absolut-vodka": { body: [[16, 78], [16, 104, 6], [38, 124, 26], [38, 312, 9]], level: 120, parts: `${solid(15, 54, 28, STEEL, 3)}<circle cx="60" cy="146" r="9" fill="${STEEL}"/>${box(28, 176, 11, "#1c479b", 1)}${box(17, 194, 9, "#1c479b", 1)}${lines(216, "#1c479b99", 26, 28, 24, 27, 18)}` },
    "grey-goose": { body: [[10, 32], [11, 100, 40], [33, 180, 60], [33, 312, 7]], glass: "#dbe5ec", parts: `${solid(12, 12, 40, "#24539b")}<path d="M27 246C40 226 50 232 60 238S84 244 93 230V290H27Z" fill="#6f9fce"/><path d="M27 262C44 250 60 258 93 252V290H27Z" fill="#24539b"/>${lines(196, "#24539b", 22, 16)}` },
    "jack-daniels-old-no-7": { body: [[12, 46], [14, 66, 4], [14, 88, 4], [37, 110, 9], [37, 312, 4]], level: 112, square: true, parts: solid(14, 20, 32, "#191919", 2) + solid(35, 148, 130, "#191919", 0) + `<path d="M30 153H90V273H30Z" fill="none" stroke="#e9e6df" stroke-width="1.5"/>` + lines(166, "#e9e6df", 24, 20) + `<ellipse cx="60" cy="202" rx="16" ry="12" fill="none" stroke="#e9e6df" stroke-width="2"/>` + lines(226, "#e9e6df", 24, 18, 24, 12) },
    "makers-mark": { body: cylinder(12, 44, 94, 38, 16, 8), level: 116, square: true, parts: `<path id="wax" d="M45 26Q45 18 53 18H67Q75 18 75 26V92Q75 104 71 104T68 94V88Q66 84 64 92V118Q64 126 60 126T56 116V90Q54 84 52 92V100Q51 108 48 106T45 96Z" fill="#b3202a"/><path d="M45 26Q45 18 53 18H67Q75 18 75 26V92H45Z" fill="url(#light)"/>${solid(32, 164, 104, PAPER, 0)}<circle cx="60" cy="188" r="11" fill="none" stroke="${INK}" stroke-width="2"/>${lines(212, INK, 24, 26, 18)}${lines(242, "#b3202a", 14)}` },
    "patron-silver": { body: [[13, 108], [13, 144, 8], [37, 164, 22], [45, 312, 18]], level: 162, parts: `<circle cx="60" cy="88" r="18" fill="${CORK}"/><circle cx="60" cy="88" r="18" fill="url(#light)"/>${solid(15, 104, 7, "#2f7a4c", 2)}<ellipse cx="60" cy="232" rx="25" ry="31" fill="#fbfbf7"/><ellipse cx="60" cy="232" rx="21" ry="27" fill="none" stroke="#2f7a4c" stroke-width="1.5"/>${lines(224, "#2f7a4c", 15, 17, 10)}` },
    cointreau: { body: cylinder(13, 56, 100, 40, 12, 5), glass: "#b4561d", square: true, parts: solid(15, 30, 32, "#8c3f14", 2) + solid(33, 158, 100, PAPER, 0) + `<path d="M31 162H89V254H31Z" fill="none" stroke="${GOLD}" stroke-width="1.5"/><path d="M19 134L60 150L101 134V142L60 158L19 142Z" fill="#b4232a"/>` + lines(180, "#6b2f12", 24, 24) + lines(204, "#b4232a", 13) + lines(220, "#6c7075", 20, 22, 14) },
    "disaronno-originale": { body: [[16, 104], [16, 126, 4], [42, 142, 8], [42, 312, 4]], level: 146, square: true, parts: `${solid(23, 62, 44, "#1b1715", 2)}<g stroke="#fff5" stroke-width="1.3" fill="none"><path d="M24 160L96 196M24 196L96 160M24 268L96 304M24 304L96 268M20 178H100M20 286H100"/></g>${solid(30, 200, 62, "#d9b45f", 0)}<path d="M33 203H87V259H33Z" fill="none" stroke="#6b2f12" stroke-width="1.3"/>${lines(218, "#4a2312", 21, 24, 14)}` },
    frangelico: { body: [[9, 40], [17, 62, 10], [13, 92, 10], [24, 132, 16], [31, 194, 16], [26, 216, 8], [34, 300, 10], [34, 312, 5]], glass: "#6d3d17", parts: `${solid(10.5, 14, 30, "#3a2212", 4)}${solid(18, 144, 42, PAPER, 0)}${lines(156, "#6d3d17", 11, 13, 8)}<path d="M33 212Q60 224 87 212V218Q60 230 33 218Z" fill="#efe6d2"/><path d="M72 220Q80 244 74 276M76 219Q88 240 83 262" stroke="#efe6d2" stroke-width="3.5" fill="none"/>${solid(17, 242, 38, PAPER, 0)}${lines(253, "#6d3d17", 11, 12)}` },
    chambord: { body: "M49 128V213A50 50 0 1 0 71 213V128Z", level: 196, parts: `${solid(12.5, 104, 42, "#7a1a2b")}<path d="M46 104L48 84L54 94L60 80L66 94L72 84L74 104Z" fill="${GOLD}"/>${solid(13, 176, 8, GOLD)}<path d="M12 246H108L109 262L108 278H12L11 262Z" fill="${GOLD}"/><path d="M12 246H108L109 262L108 278H12L11 262Z" fill="url(#light)"/>${lines(260, "#4d1421", 34)}<path d="M36 232Q60 222 84 232" stroke="${GOLD}" stroke-width="2" fill="none"/>` },
    "luxardo-maraschino-originale": { body: cylinder(10, 34, 122, 30, 16, 4), glass: "#2f5b3a", parts: `${solid(11.5, 14, 40, "#b4232a")}<path d="M34 146Q60 136 86 146L90 160V308Q60 316 30 308V160Z" fill="#cfa45c"/><path d="M34 146Q60 136 86 146L90 160V308Q60 316 30 308V160Z" fill="url(#weave)"/>${solid(30, 186, 76, "#fbfaf4", 0)}${box(30, 186, 7, "#b4232a", 0)}${lines(206, "#b4232a", 24, 24)}${lines(230, "#2f5b3a", 18, 20, 12)}` },
    "st-germain": { body: [[12, 50], [13, 74, 6], [10, 88, 8], [17, 118, 16], [32, 164, 26], [25, 238, 26], [38, 300, 8], [38, 312, 4]], level: 106, parts: `${solid(13, 24, 28, "#1c1b22", 3)}${solid(6, 14, 12, "#1c1b22", 4)}<g stroke="#fff7" stroke-width="1.3" fill="none"><path d="M44 130Q48 200 40 306M52 124Q55 200 50 308M76 130Q72 200 80 306M68 124Q65 200 70 308"/></g><path d="M36 168H84L78 190L84 212H36L42 190Z" fill="#1f2450"/><path d="M40 171H80L75 190L80 209H40L45 190Z" fill="none" stroke="${GOLD}" stroke-width="1.3"/>${lines(186, "#e9d9a5", 13, 9)}` },
    malibu: { body: cylinder(12, 44, 104, 37, 34, 10), glass: "#fafaf7", parts: `${solid(13.5, 20, 30, "#1b1b1b")}<circle cx="60" cy="196" r="21" fill="#f39a1f"/><path d="M23 200H97V214Q78 208 60 214T23 214Z" fill="#fafaf7"/><path d="M61 206Q64 186 58 170M58 170Q46 162 41 172M58 170Q70 160 77 170M58 170Q52 154 44 158M58 170Q64 154 72 157" stroke="#1b1b1b" stroke-width="3" fill="none" stroke-linecap="round"/>${lines(228, "#1b1b1b", 25, 25)}${lines(250, "#c33a2c", 15)}` },
    "angostura-aromatic-bitters": { body: [[9, 148], [9, 180, 8], [25, 204, 18], [25, 312, 4]], glass: "#4a2713", parts: `${solid(12, 128, 24, "#f2c230", 3)}<path d="M30 182L42 178L60 184L78 178L90 182V304H30Z" fill="#fbf8ef"/><path d="M30 182L42 178L60 184L78 178L90 182V304H30Z" fill="url(#light)"/>${lines(198, INK, 22, 24)}<circle cx="60" cy="230" r="11" fill="none" stroke="${GOLD}" stroke-width="2.5"/>${lines(252, "#6c7075", 24, 22, 24, 23, 16)}` },
    underberg: { body: [[8, 164], [9, 204, 10], [20, 234, 16], [20, 312, 3]], glass: "#d3b07f", parts: `${solid(9.5, 152, 14, "#174a2f", 2)}<path d="M52 176L44 226V308M60 172V230M68 176L76 226V308" stroke="#0002" stroke-width="1.5" fill="none"/><path d="M40 270L80 244V268L40 294Z" fill="#174a2f"/><path d="M46 276L74 258" stroke="#fff" stroke-width="3"/>` },
    "grand-marnier": { body: [[10, 48], [10, 130, 40], [47, 232, 56], [44, 312, 18]], glass: "#8a4318", parts: `${solid(12, 20, 40, "#8f1d24", 3)}<path d="M50 108L22 196L26 200L60 126L94 200L98 196L70 108Z" fill="#b4232a"/><circle cx="60" cy="140" r="12" fill="#8f1d24"/><circle cx="60" cy="140" r="8" fill="none" stroke="#fff6"/>${solid(37, 212, 60, PAPER, 0)}${box(37, 217, 2, GOLD, 0)}${box(37, 265, 2, GOLD, 0)}${lines(230, "#8f1d24", 28, 28)}${lines(250, "#6c7075", 18)}` },
    "johnnie-walker-black-label": walker("#1c1b1a"),
    "johnnie-walker-red-label": walker("#b4232a"),
    "baileys-irish-cream": { body: cylinder(14, 72, 112, 40, 38, 15), glass: "#3a2114", parts: `${solid(15.5, 48, 32, GOLD)}<path d="M20 186Q60 166 100 186V266Q60 280 20 266Z" fill="#efe3c4"/><path d="M20 224Q40 206 60 220T100 212V266Q60 280 20 266Z" fill="#6f8a4c"/><path d="M20 244Q50 228 100 240V266Q60 280 20 266Z" fill="#41622f"/><path d="M20 186Q60 166 100 186V266Q60 280 20 266Z" fill="url(#light)"/>${lines(194, "#3a2114", 26, 18)}` },
    kahlua: { body: cylinder(13, 60, 110, 38, 20, 9), glass: "#3d1f12", parts: solid(15, 34, 32, "#b4232a", 2) + solid(38, 170, 96, "#e9b13b", 0) + box(38, 170, 8, "#b4232a", 0) + box(38, 258, 8, "#b4232a", 0) + `<path d="M34 214Q34 188 60 188T86 214Z" fill="#b4232a"/><path d="M53 214V204Q53 197 60 197T67 204V214Z" fill="#e9b13b"/>` + lines(224, "#3d1f12", 28, 28) + lines(244, "#b4232a", 18) },
    "kraken-black-spiced-rum": { body: cylinder(13, 54, 104, 38, 30, 10), level: 120, parts: `<g fill="none" stroke="#c4cdd1" stroke-width="4.5"><circle cx="41" cy="86" r="8"/><circle cx="79" cy="86" r="8"/></g>${solid(14.5, 28, 32, "#141414", 2)}${solid(36, 164, 104, "#f1efe8", 0)}<path d="M60 206Q48 178 60 176T60 206M58 204Q42 206 40 192M62 204Q78 206 80 192M57 206Q44 220 34 210M63 206Q76 220 86 210M59 208Q56 226 46 226M61 208Q64 226 74 226" fill="none" stroke="#141414" stroke-width="3.5" stroke-linecap="round"/>${lines(238, "#141414", 28, 20)}` },
    tabasco: { body: [[8, 164], [8, 190, 8], [20, 210, 14], [20, 312, 4]], glass: "#c0391f", parts: `${solid(9.5, 140, 28, "#b4232a", 2)}${solid(8.5, 172, 8, "#2f7a4c", 0)}<path d="M60 222L79 256L60 290L41 256Z" fill="#fbfaf4"/><path d="M60 230L74.500 256L60 282L45.500 256Z" fill="none" stroke="#b4232a" stroke-width="2"/>${lines(252, "#2f7a4c", 9, 11)}` },
    "rotkappchen-sekt-trocken": sparkling("#b4232a"),
};

/** Entries that share one drawing. */
export const SAME_AS: Record<string, string> = { "green-chartreuse": "chartreuse", "yellow-chartreuse": "chartreuse" };

const DEFINITIONS = `<defs>
<linearGradient id="light"><stop offset="0" stop-opacity=".3"/><stop offset=".16" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity=".1"/><stop offset=".3" stop-color="#fff" stop-opacity=".3"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-opacity="0"/><stop offset="1" stop-opacity=".28"/></linearGradient>
<linearGradient id="round"><stop offset="0" stop-opacity=".34"/><stop offset=".1" stop-opacity=".05"/><stop offset=".14" stop-color="#fff" stop-opacity=".08"/><stop offset=".19" stop-color="#fff" stop-opacity=".6"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset=".6" stop-opacity="0"/><stop offset=".88" stop-opacity=".14"/><stop offset=".94" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-opacity=".34"/></linearGradient>
<linearGradient id="flat"><stop offset="0" stop-opacity=".3"/><stop offset=".07" stop-opacity=".22"/><stop offset=".075" stop-color="#fff" stop-opacity=".5"/><stop offset=".13" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".92" stop-opacity=".06"/><stop offset=".925" stop-opacity=".26"/><stop offset="1" stop-opacity=".34"/></linearGradient>
<radialGradient id="ball" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".25"/></radialGradient>
<pattern id="weave" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H4M4 6H8M2 4V8M6 0V4" stroke="#7a5526" stroke-width="1.3" opacity=".6"/></pattern>
</defs>`;

function draw(id: string, { body, level = 0, glass, square, parts }: Bottle) {
    const path = typeof body === "string" ? body : outline(body);
    const inner = typeof body === "string" ? body : outline(body, 2.5);
    const liquid = glass?.length === 7 ? "" : `<clipPath id="level-${id}"><rect y="${level}" width="120" height="320"/></clipPath><path d="${inner}" fill="var(--liquid)" clip-path="url(#level-${id})"/>`;
    return `<symbol id="bottle-${id}" viewBox="0 0 120 320"><path d="${path}" fill="${glass?.length === 7 ? glass : "var(--glass)"}"/>${liquid}${glass?.length === 9 ? `<path d="${path}" fill="${glass.slice(0, 7)}" opacity=".28"/>` : ""}<path d="${path}" fill="url(#${square ? "flat" : "round"})"/><path d="${path}" fill="none" stroke="var(--edge)" stroke-width="1.2"/>${parts}</symbol>`;
}

const ALL = Object.entries({ ...STANDARD, ...FAMOUS } as Record<string, Bottle>);
const drawn = (wanted: (id: string) => boolean) => ALL.filter(([id]) => wanted(id)).map(([id, bottle]) => draw(id, bottle)).join("");
/** The drawings a page shows at once, and the others, which only the search needs. */
export const spriteOf = (shapes: Set<string>) => DEFINITIONS + drawn((id) => shapes.has(id));
export const restOf = (shapes: Set<string>) => drawn((id) => !shapes.has(id));
