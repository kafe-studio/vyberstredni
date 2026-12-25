/**
 * Maths practice: every exercise is generated, so there is always a new one and the answer is computed, never typed
 * by hand. Level 1–3 makes the numbers and steps harder. Topics follow the CERMAT exam for 9th graders without the
 * ones dropped from 2027 (squares of binomials, cylinders, circle constructions; LCM/GCD only of two numbers).
 */
import { formatFraction, formatNumber, gcd, lcm, reduce, type Exercise, type Fraction, type Random } from "./core";

export type Level = 1 | 2 | 3;
export type MathExercise = Omit<Exercise, "topic">;
export type MathGenerator = (random: Random, level: Level) => MathExercise;

/** −5 → "(−5)" inside an expression; positive numbers as they are. */
const inner = (value: number) => (value < 0 ? `(−${formatNumber(-value)})` : formatNumber(value));
const signed = (value: number) => formatNumber(value);
const frac = (value: Fraction) => formatFraction(value);
const number = (value: number | Fraction, unit?: string, reduced = false) => ({
  kind: "number" as const,
  value: typeof value === "number" ? String(value) : `${value.num}/${value.den}`,
  unit,
  reduced,
});
/** "1 rohlík", "3 rohlíky", "5 rohlíků". */
const plural = (count: number, one: string, few: string, many: string) => (count === 1 ? one : count >= 2 && count <= 4 ? few : many);
/** Exact decimal arithmetic on hundredths/thousandths, avoiding 0.1 + 0.2 surprises. */
const round = (value: number, places = 6) => Number(value.toFixed(places));

// --- Zlomky -------------------------------------------------------------------------------------------------------

const fractions: MathGenerator = (random, level) => {
  const maxDen = level === 1 ? 10 : level === 2 ? 12 : 20;
  const operation = level === 1 ? random.pick(["+", "−"] as const) : random.pick(["+", "−", "·", ":"] as const);
  const make = (): Fraction => {
    const den = random.int(2, maxDen);
    const num = random.int(1, den - 1) * (level === 3 && random.chance(0.3) ? -1 : 1);
    return reduce({ num, den });
  };
  const a = make();
  const b = make();
  const steps: string[] = [];
  let result: Fraction;
  if (operation === "+" || operation === "−") {
    const common = lcm(a.den, b.den);
    const an = a.num * (common / a.den);
    const bn = b.num * (common / b.den);
    const sum = operation === "+" ? an + bn : an - bn;
    result = reduce({ num: sum, den: common });
    steps.push(`Společný jmenovatel je nejmenší společný násobek ${a.den} a ${b.den}, tedy ${common}.`);
    steps.push(`Rozšiř zlomky: ${frac(a)} = ${an}/${common}, ${frac(b)} = ${bn}/${common}.`);
    steps.push(`${operation === "+" ? "Sečti" : "Odečti"} čitatele: ${an} ${operation} ${inner(bn)} = ${sum}, tedy ${sum}/${common}.`);
  } else if (operation === "·") {
    const raw = { num: a.num * b.num, den: a.den * b.den };
    result = reduce(raw);
    steps.push(`Vynásob čitatele čitatelem a jmenovatele jmenovatelem: ${raw.num}/${raw.den}.`);
  } else {
    const raw = { num: a.num * b.den, den: a.den * b.num };
    result = reduce(raw);
    steps.push(`Dělit zlomkem znamená násobit převrácenou hodnotou: ${frac(a)} · ${b.den}/${b.num}.`);
    steps.push(`Vynásob: ${raw.num}/${raw.den}.`);
  }
  steps.push(`Zkrať na základní tvar: ${frac(result)}.`);
  return {
    id: `fr:${a.num}/${a.den}${operation}${b.num}/${b.den}`,
    prompt: `Vypočítej a výsledek zapiš jako zlomek v základním tvaru:\n${frac(a)} ${operation} ${b.num < 0 ? `(${frac(b)})` : frac(b)}`,
    answer: number(result, undefined, true),
    steps,
  };
};

// --- Desetinná čísla ----------------------------------------------------------------------------------------------

const decimals: MathGenerator = (random, level) => {
  const places = level === 1 ? 1 : 2;
  const pickDecimal = (max: number) => round(random.int(1, max * 10 ** places) / 10 ** places, places);
  const operation = level === 1 ? random.pick(["+", "−"] as const) : random.pick(["+", "−", "·", ":"] as const);
  let a = pickDecimal(level === 3 ? 100 : 20);
  let b = pickDecimal(level === 3 ? 50 : 10);
  let result: number;
  const steps: string[] = [];
  if (operation === "+") {
    result = round(a + b);
    steps.push("Zapiš čísla pod sebe tak, aby desetinné čárky byly pod sebou, a sečti.");
  } else if (operation === "−") {
    if (b > a) [a, b] = [b, a];
    result = round(a - b);
    steps.push("Zapiš čísla pod sebe tak, aby desetinné čárky byly pod sebou, a odečti.");
  } else if (operation === "·") {
    a = round(random.int(2, 99) / 10, 1);
    b = round(random.int(2, level === 3 ? 99 : 9) / (level === 3 ? 10 : 1), 1);
    result = round(a * b);
    steps.push("Vynásob čísla, jako by čárky nebyly, a pak odděl tolik desetinných míst, kolik jich mají oba činitele dohromady.");
  } else {
    b = level === 3 ? round(random.int(2, 25) / 10, 1) : random.int(2, 9);
    result = round(random.int(2, 60) / 10, 1);
    a = round(result * b);
    steps.push(b % 1 === 0 ? "Děl jako obvykle; desetinnou čárku ve výsledku napiš, když ji přejdeš v dělenci." : "Posuň čárku v děliteli i dělenci o stejný počet míst doprava, aby dělitel byl celé číslo.");
  }
  steps.push(`${formatNumber(a)} ${operation} ${formatNumber(b)} = ${formatNumber(result)}`);
  return {
    id: `de:${a}${operation}${b}`,
    prompt: `Vypočítej:\n${formatNumber(a)} ${operation} ${formatNumber(b)}`,
    answer: number(result),
    steps,
  };
};

// --- Procenta -----------------------------------------------------------------------------------------------------

const percents: MathGenerator = (random, level) => {
  const kind = random.int(1, level === 1 ? 2 : 4);
  if (kind === 1) {
    const percent = random.pick([5, 10, 20, 25, 30, 40, 50, 60, 75, 15, 12, 35]);
    const base = random.pick([20, 40, 60, 80, 120, 200, 240, 300, 400, 500, 640, 800]);
    const result = round((base * percent) / 100);
    return {
      id: `pc1:${percent}:${base}`,
      prompt: `Kolik je ${percent} % z čísla ${formatNumber(base)}?`,
      answer: number(result),
      steps: [`1 % z ${formatNumber(base)} je ${formatNumber(base / 100)}.`, `${percent} % je ${percent} · ${formatNumber(base / 100)} = ${formatNumber(result)}.`],
    };
  }
  if (kind === 2) {
    const percent = random.pick([10, 20, 25, 40, 50, 5, 75, 30]);
    const whole = random.pick([40, 60, 80, 120, 200, 360, 400, 600, 1000]);
    const part = round((whole * percent) / 100);
    return {
      id: `pc2:${percent}:${whole}`,
      prompt: `Číslo ${formatNumber(part)} je ${percent} % z jakého čísla?`,
      answer: number(whole),
      steps: [`${percent} % … ${formatNumber(part)}, takže 1 % … ${formatNumber(part)} : ${percent} = ${formatNumber(part / percent)}.`, `100 % … ${formatNumber(part / percent)} · 100 = ${formatNumber(whole)}.`],
    };
  }
  if (kind === 3) {
    const whole = random.pick([20, 25, 40, 50, 80, 200, 250, 400]);
    const percent = random.pick([5, 10, 15, 20, 25, 30, 40, 60, 75, 80]);
    const part = round((whole * percent) / 100);
    if (part % 1 !== 0) return percents(random, level);
    return {
      id: `pc3:${part}:${whole}`,
      prompt: `Kolik procent je ${formatNumber(part)} z ${formatNumber(whole)}?`,
      answer: number(percent, "%"),
      steps: [`Poměr části a celku: ${formatNumber(part)} : ${formatNumber(whole)} = ${formatNumber(part / whole)}.`, `Převeď na procenta (· 100): ${percent} %.`],
    };
  }
  const price = random.pick([200, 400, 500, 800, 1200, 1500, 2000, 2400]);
  const percent = random.pick([10, 15, 20, 25, 30, 40]);
  const up = random.chance(0.5);
  const result = round(price * (up ? 1 + percent / 100 : 1 - percent / 100));
  return {
    id: `pc4:${price}:${percent}:${up}`,
    prompt: up
      ? `Cena zboží ${formatNumber(price)} Kč se zvýšila o ${percent} %. Kolik korun stojí teď?`
      : `Zboží za ${formatNumber(price)} Kč je zlevněné o ${percent} %. Kolik korun stojí po slevě?`,
    answer: number(result, "Kč"),
    steps: [
      `${percent} % z ${formatNumber(price)} Kč je ${formatNumber((price * percent) / 100)} Kč.`,
      `${up ? "Přičti" : "Odečti"}: ${formatNumber(price)} ${up ? "+" : "−"} ${formatNumber((price * percent) / 100)} = ${formatNumber(result)} Kč.`,
    ],
  };
};

// --- Mocniny a odmocniny ------------------------------------------------------------------------------------------

const powers: MathGenerator = (random, level) => {
  const kind = random.int(1, level === 1 ? 2 : level === 2 ? 4 : 5);
  if (kind === 1) {
    const base = random.int(2, level === 1 ? 15 : 25);
    return { id: `pw1:${base}`, prompt: `Vypočítej: ${base}²`, answer: number(base * base), steps: [`${base}² = ${base} · ${base} = ${base * base}.`] };
  }
  if (kind === 2) {
    const root = random.int(2, level === 1 ? 15 : 30);
    return { id: `pw2:${root}`, prompt: `Vypočítej: √${root * root}`, answer: number(root), steps: [`Hledáš číslo, jehož druhá mocnina je ${root * root}: ${root} · ${root} = ${root * root}, tedy √${root * root} = ${root}.`] };
  }
  if (kind === 3) {
    const base = random.int(2, 12);
    const negativeInside = random.chance(0.5);
    const value = negativeInside ? base * base : -(base * base);
    return {
      id: `pw3:${base}:${negativeInside}`,
      prompt: `Vypočítej: ${negativeInside ? `(−${base})²` : `−${base}²`}`,
      answer: number(value),
      steps: [negativeInside ? `Umocňuje se celá závorka: (−${base}) · (−${base}) = ${value}.` : `Mocnina se týká jen čísla ${base}, mínus zůstává před ním: −(${base} · ${base}) = ${value}.`],
    };
  }
  if (kind === 4) {
    const base = random.int(2, 5);
    const exponent = base === 2 ? random.int(3, 7) : 3;
    const value = base ** exponent;
    return { id: `pw4:${base}:${exponent}`, prompt: `Vypočítej: ${base}${exponent === 3 ? "³" : `^${exponent}`}`, answer: number(value), steps: [`${Array(exponent).fill(base).join(" · ")} = ${value}.`] };
  }
  const a = random.int(2, 9);
  const b = random.int(2, 9);
  const value = a * a + b * b - (a * b);
  return {
    id: `pw5:${a}:${b}`,
    prompt: `Vypočítej: ${a}² + ${b}² − ${a} · ${b}`,
    answer: number(value),
    steps: [`Nejdřív mocniny a násobení: ${a * a} + ${b * b} − ${a * b}.`, `Pak sčítej a odčítej zleva: ${value}.`],
  };
};

// --- Lineární rovnice ---------------------------------------------------------------------------------------------

const equations: MathGenerator = (random, level) => {
  const x = random.int(-9, 12) || 3;
  if (level === 1) {
    const a = random.int(2, 9);
    const b = random.int(-15, 15);
    const c = a * x + b;
    return {
      id: `eq1:${a}:${b}:${c}`,
      prompt: `Vyřeš rovnici a napiš, čemu se rovná x:\n${a}x ${b < 0 ? "−" : "+"} ${Math.abs(b)} = ${signed(c)}`,
      answer: number(x),
      steps: [`Převeď ${b < 0 ? `−${Math.abs(b)}` : b} na pravou stranu: ${a}x = ${signed(c)} ${b < 0 ? "+" : "−"} ${Math.abs(b)} = ${signed(c - b)}.`, `Vyděl obě strany číslem ${a}: x = ${signed(x)}.`],
    };
  }
  if (level === 2) {
    const a = random.int(2, 7);
    const c = random.int(1, 9);
    const b = random.int(-8, 8);
    if (a === c) return equations(random, level);
    const d = a * (x + b) - c * x;
    return {
      id: `eq2:${a}:${b}:${c}:${d}`,
      prompt: `Vyřeš rovnici a napiš, čemu se rovná x:\n${a}(x ${b < 0 ? "−" : "+"} ${Math.abs(b)}) = ${c === 1 ? "" : c}x ${d < 0 ? "−" : "+"} ${Math.abs(d)}`,
      answer: number(x),
      steps: [
        `Roznásob závorku: ${a}x ${a * b < 0 ? "−" : "+"} ${Math.abs(a * b)} = ${c === 1 ? "" : c}x ${d < 0 ? "−" : "+"} ${Math.abs(d)}.`,
        `Neznámé převeď doleva, čísla doprava: ${a - c}x = ${signed(d - a * b)}.`,
        `Vyděl číslem ${a - c}: x = ${signed(x)}.`,
      ],
    };
  }
  const a = random.pick([2, 3, 4, 5, 6]);
  const b = random.int(1, 9);
  const solution = a * random.int(-4, 6);
  const c = solution / a + b;
  return {
    id: `eq3:${a}:${b}:${c}`,
    prompt: `Vyřeš rovnici a napiš, čemu se rovná x:\nx/${a} + ${b} = ${signed(c)}`,
    answer: number(solution),
    steps: [`Odečti ${b}: x/${a} = ${signed(c - b)}.`, `Vynásob obě strany číslem ${a}: x = ${signed(solution)}.`],
  };
};

// --- Výrazy -------------------------------------------------------------------------------------------------------

const expressions: MathGenerator = (random, level) => {
  const x = level === 1 ? random.int(1, 6) : random.int(-5, 5) || -2;
  if (level === 1) {
    const a = random.int(2, 9);
    const b = random.int(1, 20);
    const value = a * x + b;
    return {
      id: `ex1:${a}:${b}:${x}`,
      prompt: `Vypočítej hodnotu výrazu ${a}x + ${b} pro x = ${x}.`,
      answer: number(value),
      steps: [`Dosaď: ${a} · ${x} + ${b} = ${a * x} + ${b} = ${value}.`],
    };
  }
  if (level === 2) {
    const a = random.int(1, 4);
    const b = random.int(-6, 6);
    const c = random.int(-9, 9);
    const value = a * x * x + b * x + c;
    const terms = `${a === 1 ? "" : a}x² ${b < 0 ? "−" : "+"} ${Math.abs(b)}x ${c < 0 ? "−" : "+"} ${Math.abs(c)}`;
    return {
      id: `ex2:${a}:${b}:${c}:${x}`,
      prompt: `Vypočítej hodnotu výrazu ${terms} pro x = ${signed(x)}.`,
      answer: number(value),
      steps: [
        `Dosaď ${inner(x)} za x: ${a} · ${inner(x)}² ${b < 0 ? "−" : "+"} ${Math.abs(b)} · ${inner(x)} ${c < 0 ? "−" : "+"} ${Math.abs(c)}.`,
        `${inner(x)}² = ${x * x}, takže ${a * x * x} ${b * x < 0 ? "−" : "+"} ${Math.abs(b * x)} ${c < 0 ? "−" : "+"} ${Math.abs(c)} = ${signed(value)}.`,
      ],
    };
  }
  const y = random.int(-4, 4) || 3;
  const a = random.int(2, 5);
  const b = random.int(2, 5);
  const value = a * x * y - b * y * y + x;
  return {
    id: `ex3:${a}:${b}:${x}:${y}`,
    prompt: `Vypočítej hodnotu výrazu ${a}xy − ${b}y² + x pro x = ${signed(x)} a y = ${signed(y)}.`,
    answer: number(value),
    steps: [
      `Dosaď: ${a} · ${inner(x)} · ${inner(y)} − ${b} · ${inner(y)}² + ${inner(x)}.`,
      `= ${signed(a * x * y)} − ${b * y * y} + ${inner(x)} = ${signed(value)}.`,
    ],
  };
};

// --- Převody jednotek ---------------------------------------------------------------------------------------------

type UnitFamily = { name: string; units: readonly (readonly [string, number])[] };
const UNIT_FAMILIES: readonly UnitFamily[] = [
  { name: "délka", units: [["mm", 0.001], ["cm", 0.01], ["dm", 0.1], ["m", 1], ["km", 1000]] },
  { name: "hmotnost", units: [["g", 1], ["kg", 1000], ["t", 1_000_000]] },
  { name: "objem", units: [["ml", 0.001], ["cl", 0.01], ["dl", 0.1], ["l", 1], ["hl", 100]] },
  { name: "obsah", units: [["cm²", 0.0001], ["dm²", 0.01], ["m²", 1], ["a", 100], ["ha", 10_000]] },
  { name: "objem těles", units: [["cm³", 0.001], ["dm³", 1], ["m³", 1000]] },
  { name: "čas", units: [["s", 1], ["min", 60], ["h", 3600]] },
];

const units: MathGenerator = (random, level) => {
  const family = random.pick(level === 1 ? UNIT_FAMILIES.filter((item) => ["délka", "hmotnost", "čas"].includes(item.name)) : UNIT_FAMILIES);
  const [from, to] = random.shuffle(family.units).slice(0, 2);
  if (!from || !to) return units(random, level);
  const ratio = from[1] / to[1];
  const value = level === 3 ? round(random.int(1, 999) / 10, 1) : random.pick([1, 2, 3, 4, 5, 6, 8, 12, 15, 20, 25, 30, 45, 50, 120, 250, 1500, 3600]);
  const result = round(value * ratio, 8);
  if (result >= 1e7 || round(result, 4) !== result || (family.name === "čas" && result % 0.5 !== 0)) return units(random, level);
  return {
    id: `un:${value}${from[0]}>${to[0]}`,
    prompt: `Převeď: ${formatNumber(value)} ${from[0]} = ? ${to[0]}`,
    answer: number(result, to[0]),
    steps: [
      ratio >= 1
        ? `1 ${from[0]} = ${formatNumber(ratio)} ${to[0]}, proto násob: ${formatNumber(value)} · ${formatNumber(ratio)} = ${formatNumber(result, 6)} ${to[0]}.`
        : `1 ${to[0]} = ${formatNumber(1 / ratio)} ${from[0]}, proto děl: ${formatNumber(value)} : ${formatNumber(1 / ratio)} = ${formatNumber(result, 6)} ${to[0]}.`,
    ],
  };
};

// --- Poměr a měřítko ----------------------------------------------------------------------------------------------

const ratios: MathGenerator = (random, level) => {
  const kind = random.int(1, level === 1 ? 2 : 4);
  if (kind === 1) {
    const a = random.int(1, 5);
    const b = random.int(a + 1, 9);
    if (gcd(a, b) !== 1) return ratios(random, level);
    const part = random.int(5, 40);
    const total = (a + b) * part;
    return {
      id: `ra1:${a}:${b}:${total}`,
      prompt: `Rozděl ${formatNumber(total)} v poměru ${a} : ${b}. Kolik připadne na větší část?`,
      answer: number(b * part),
      steps: [`Celkem ${a} + ${b} = ${a + b} dílů, jeden díl je ${formatNumber(total)} : ${a + b} = ${part}.`, `Větší část má ${b} dílů: ${b} · ${part} = ${b * part}.`],
    };
  }
  if (kind === 2) {
    const divisor = random.int(2, 9);
    const a = random.int(1, 6);
    const b = random.int(1, 9);
    if (gcd(a, b) !== 1 || a === b) return ratios(random, level);
    return {
      id: `ra2:${a * divisor}:${b * divisor}`,
      prompt: `Zkrať poměr na základní tvar: ${a * divisor} : ${b * divisor}`,
      answer: { kind: "text", accepted: [`${a} : ${b}`, `${a}:${b}`], placeholder: "např. 2 : 3" },
      steps: [`Největší společný dělitel čísel ${a * divisor} a ${b * divisor} je ${divisor}.`, `Vyděl jím obě čísla: ${a} : ${b}.`],
    };
  }
  if (kind === 3) {
    const scale = random.pick([10_000, 20_000, 25_000, 50_000, 100_000]);
    const map = random.pick([2, 3, 4, 5, 6, 8, 12]);
    const km = round((map * scale) / 100_000, 3);
    return {
      id: `ra3:${scale}:${map}`,
      prompt: `Mapa má měřítko 1 : ${formatNumber(scale)}. Kolik kilometrů ve skutečnosti odpovídá ${map} cm na mapě?`,
      answer: number(km, "km"),
      steps: [`${map} cm na mapě je ve skutečnosti ${map} · ${formatNumber(scale)} = ${formatNumber(map * scale)} cm.`, `${formatNumber(map * scale)} cm = ${formatNumber(km)} km (1 km = 100 000 cm).`],
    };
  }
  const base = random.pick([24, 36, 40, 48, 60, 72, 120]);
  const [p, q] = random.pick([[3, 4], [5, 4], [2, 3], [3, 2], [5, 6], [7, 4]] as const);
  if ((base * p) % q !== 0) return ratios(random, level);
  const result = (base * p) / q;
  return {
    id: `ra4:${base}:${p}:${q}`,
    prompt: `${p > q ? "Zvětši" : "Zmenši"} číslo ${base} v poměru ${p} : ${q}.`,
    answer: number(result),
    steps: [`Vyděl číslem ${q} a vynásob číslem ${p}: ${base} : ${q} · ${p} = ${result}.`],
  };
};

// --- Slovní úlohy -------------------------------------------------------------------------------------------------

const wordProblems: MathGenerator = (random, level) => {
  const kind = random.int(1, level === 1 ? 3 : 5);
  if (kind === 1) {
    const count = random.int(2, 6);
    const price = random.int(3, 25);
    const want = random.int(count + 1, 12);
    return {
      id: `wp1:${count}:${price}:${want}`,
      prompt: `${count} ${plural(count, "rohlík", "rohlíky", "rohlíků")} stojí ${count * price} Kč. Kolik korun zaplatíš za ${want} ${plural(want, "rohlík", "rohlíky", "rohlíků")}?`,
      answer: number(want * price, "Kč"),
      steps: [`Jeden rohlík stojí ${count * price} : ${count} = ${price} Kč.`, `${want} rohlíků stojí ${want} · ${price} = ${want * price} Kč.`],
    };
  }
  if (kind === 2) {
    const speed = random.pick([40, 50, 60, 72, 80, 90, 100, 120]);
    const minutes = random.pick([15, 20, 30, 45, 90, 120, 150]);
    const km = round((speed * minutes) / 60, 2);
    return {
      id: `wp2:${speed}:${minutes}`,
      prompt: `Auto jede stálou rychlostí ${speed} km/h. Kolik kilometrů ujede za ${minutes} minut?`,
      answer: number(km, "km"),
      steps: [`${minutes} min = ${formatNumber(minutes / 60)} h.`, `Dráha = rychlost · čas = ${speed} · ${formatNumber(minutes / 60)} = ${formatNumber(km)} km.`],
    };
  }
  if (kind === 3) {
    const workers = random.int(2, 6);
    const days = random.int(2, 12);
    const options = [2, 3, 4, 6, 8, 12].filter((value) => value !== workers && (workers * days) % value === 0);
    if (options.length === 0) return wordProblems(random, level);
    const others = random.pick(options);
    return {
      id: `wp3:${workers}:${days}:${others}`,
      prompt: `Práce by ${workers} dělníkům trvala ${days} ${plural(days, "den", "dny", "dní")}. Kolik dní by trvala ${others} dělníkům, kteří pracují stejně rychle?`,
      answer: number((workers * days) / others, "dní"),
      steps: [`Nepřímá úměra: práce celkem je ${workers} · ${days} = ${workers * days} „dělnických dní“.`, `${others} dělníků: ${workers * days} : ${others} = ${(workers * days) / others} dní.`],
    };
  }
  if (kind === 4) {
    const [a, b] = random.pick([[3, 6], [4, 12], [6, 12], [10, 15], [2, 6], [12, 24], [5, 20], [6, 3], [4, 4], [8, 24]] as const);
    const result = reduce({ num: a * b, den: a + b });
    return {
      id: `wp4:${a}:${b}`,
      prompt: `První čerpadlo napustí nádrž za ${a} hodin, druhé za ${b} hodin. Za kolik hodin ji napustí obě najednou?`,
      answer: number(result, "h"),
      steps: [
        `Za hodinu napustí první 1/${a} nádrže, druhé 1/${b} nádrže, dohromady ${frac(reduce({ num: a + b, den: a * b }))} nádrže.`,
        `Celou nádrž napustí za převrácenou hodnotu: ${frac(result)} h${result.den === 1 ? "" : ` = ${formatNumber(result.num / result.den)} h`}.`,
      ],
    };
  }
  const smaller = random.int(10, 80);
  const count = level === 3 ? 3 : 2;
  const sum = Array.from({ length: count }, (_, index) => smaller + index).reduce((total, value) => total + value, 0);
  return {
    id: `wp5:${smaller}:${count}`,
    prompt: `Součet ${count === 2 ? "dvou" : "tří"} po sobě jdoucích přirozených čísel je ${sum}. Které je z nich nejmenší?`,
    answer: number(smaller),
    steps: [
      `Označ nejmenší číslo n. ${count === 2 ? "n + (n + 1)" : "n + (n + 1) + (n + 2)"} = ${sum}.`,
      `${count}n + ${count === 2 ? 1 : 3} = ${sum}, tedy n = ${smaller}.`,
    ],
  };
};

// --- Geometrie ----------------------------------------------------------------------------------------------------

const PYTHAGOREAN = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [7, 24, 25], [9, 12, 15], [20, 21, 29], [12, 16, 20]] as const;

const geometry: MathGenerator = (random, level) => {
  const kind = random.int(1, level === 1 ? 3 : 6);
  if (kind === 1) {
    const a = random.int(3, 20);
    const b = random.int(2, 15);
    const area = random.chance(0.5);
    return {
      id: `ge1:${a}:${b}:${area}`,
      prompt: `Obdélník má strany ${a} cm a ${b} cm. Jaký je jeho ${area ? "obsah (v cm²)" : "obvod (v cm)"}?`,
      answer: number(area ? a * b : 2 * (a + b), area ? "cm²" : "cm"),
      steps: [area ? `Obsah obdélníku S = a · b = ${a} · ${b} = ${a * b} cm².` : `Obvod obdélníku o = 2 · (a + b) = 2 · (${a} + ${b}) = ${2 * (a + b)} cm.`],
    };
  }
  if (kind === 2) {
    const alpha = random.int(20, 100);
    const beta = random.int(20, 150 - alpha);
    return {
      id: `ge2:${alpha}:${beta}`,
      prompt: `Dva vnitřní úhly trojúhelníku mají velikost ${alpha}° a ${beta}°. Jakou velikost má třetí úhel?`,
      answer: number(180 - alpha - beta, "°"),
      steps: [`Součet vnitřních úhlů trojúhelníku je 180°.`, `180° − ${alpha}° − ${beta}° = ${180 - alpha - beta}°.`],
    };
  }
  if (kind === 3) {
    const a = random.int(2, 12);
    const v = random.int(2, 12);
    return {
      id: `ge3:${a}:${v}`,
      prompt: `Trojúhelník má stranu a = ${a} cm a výšku k ní vₐ = ${v} cm. Jaký je jeho obsah (v cm²)?`,
      answer: number((a * v) / 2, "cm²"),
      steps: [`Obsah trojúhelníku S = a · vₐ / 2 = ${a} · ${v} / 2 = ${formatNumber((a * v) / 2)} cm².`],
    };
  }
  if (kind === 4) {
    const [a, b, c] = random.pick(PYTHAGOREAN);
    const askHypotenuse = random.chance(0.5);
    return {
      id: `ge4:${a}:${b}:${askHypotenuse}`,
      prompt: askHypotenuse
        ? `Pravoúhlý trojúhelník má odvěsny ${a} cm a ${b} cm. Jak dlouhá je přepona (v cm)?`
        : `Pravoúhlý trojúhelník má přeponu ${c} cm a jednu odvěsnu ${a} cm. Jak dlouhá je druhá odvěsna (v cm)?`,
      answer: number(askHypotenuse ? c : b, "cm"),
      steps: askHypotenuse
        ? [`Pythagorova věta: c² = a² + b² = ${a * a} + ${b * b} = ${c * c}.`, `c = √${c * c} = ${c} cm.`]
        : [`Pythagorova věta: b² = c² − a² = ${c * c} − ${a * a} = ${b * b}.`, `b = √${b * b} = ${b} cm.`],
    };
  }
  if (kind === 5) {
    const r = random.int(1, 10);
    const area = random.chance(0.5);
    const value = round(area ? 3.14 * r * r : 2 * 3.14 * r, 2);
    return {
      id: `ge5:${r}:${area}`,
      prompt: `Kruh má poloměr ${r} cm. Vypočítej jeho ${area ? "obsah (v cm²)" : "obvod (v cm)"}, počítej s π ≐ 3,14.`,
      answer: number(value, area ? "cm²" : "cm"),
      steps: [area ? `S = π · r² ≐ 3,14 · ${r}² = 3,14 · ${r * r} = ${formatNumber(value)} cm².` : `o = 2 · π · r ≐ 2 · 3,14 · ${r} = ${formatNumber(value)} cm.`],
    };
  }
  const a = random.int(2, 10);
  const b = random.int(2, 10);
  const c = random.int(2, 10);
  const surface = random.chance(0.4);
  return {
    id: `ge6:${a}:${b}:${c}:${surface}`,
    prompt: `Kvádr má rozměry ${a} cm, ${b} cm a ${c} cm. Jaký je jeho ${surface ? "povrch (v cm²)" : "objem (v cm³)"}?`,
    answer: number(surface ? 2 * (a * b + a * c + b * c) : a * b * c, surface ? "cm²" : "cm³"),
    steps: surface
      ? [`S = 2 · (ab + ac + bc) = 2 · (${a * b} + ${a * c} + ${b * c}) = ${2 * (a * b + a * c + b * c)} cm².`]
      : [`V = a · b · c = ${a} · ${b} · ${c} = ${a * b * c} cm³.`],
  };
};

// --- Dělitelnost --------------------------------------------------------------------------------------------------

const divisibility: MathGenerator = (random, level) => {
  const common = random.int(2, level === 1 ? 6 : 12);
  const a = common * random.int(2, level === 3 ? 12 : 7);
  const b = common * random.int(2, level === 3 ? 12 : 7);
  if (a === b) return divisibility(random, level);
  const askGcd = random.chance(0.5);
  const value = askGcd ? gcd(a, b) : lcm(a, b);
  return {
    id: `dv:${a}:${b}:${askGcd}`,
    prompt: `Urči ${askGcd ? "největší společný dělitel" : "nejmenší společný násobek"} čísel ${a} a ${b}.`,
    answer: number(value),
    steps: askGcd
      ? [`Rozlož na prvočinitele, nebo hledej největší číslo, kterým jsou dělitelná obě: ${a} : ${value} = ${a / value}, ${b} : ${value} = ${b / value}.`, `D(${a}, ${b}) = ${value}.`]
      : [`n(${a}, ${b}) = ${a} · ${b} : D(${a}, ${b}) = ${a * b} : ${gcd(a, b)} = ${value}.`],
  };
};

// --- Počítání se zápornými čísly a pořadí operací -----------------------------------------------------------------

const arithmetic: MathGenerator = (random, level) => {
  const a = random.int(-15, 15) || 7;
  const b = random.int(2, 9) * (level >= 2 && random.chance(0.5) ? -1 : 1);
  const c = random.int(2, 9) * (random.chance(0.5) ? -1 : 1);
  const divisor = random.int(2, 6);
  const d = divisor * random.int(1, 9) * (level === 3 && random.chance(0.5) ? -1 : 1);
  const product = b * c;
  const quotient = d / divisor;
  const value = a + product - quotient;
  return {
    id: `ar:${a}:${b}:${c}:${d}:${divisor}`,
    prompt: `Vypočítej:\n${signed(a)} + ${inner(b)} · ${inner(c)} − ${inner(d)} : ${divisor}`,
    answer: number(value),
    steps: [
      `Násobení a dělení má přednost: ${inner(b)} · ${inner(c)} = ${signed(product)}, ${inner(d)} : ${divisor} = ${signed(quotient)}.`,
      `Pak zleva sčítej a odčítej: ${signed(a)} + ${inner(product)} − ${inner(quotient)} = ${signed(value)}.`,
    ],
  };
};

export const MATH_GENERATORS: Record<string, MathGenerator> = {
  zlomky: fractions,
  "desetinna-cisla": decimals,
  procenta: percents,
  mocniny: powers,
  rovnice: equations,
  vyrazy: expressions,
  jednotky: units,
  pomer: ratios,
  "slovni-ulohy": wordProblems,
  geometrie: geometry,
  delitelnost: divisibility,
  pocitani: arithmetic,
};
