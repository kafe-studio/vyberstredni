import { createRandom, type Exercise } from "./core";
import { CZECH_BANKS } from "./czech";
import { MATH_GENERATORS, type Level } from "./math";
import type { PictogramName } from "../pictograms";

export type Subject = "matematika" | "cestina";
export type Topic = { id: string; subject: Subject; title: string; description: string; pictogram: PictogramName };

export const SUBJECTS: readonly { id: Subject; title: string; pictogram: PictogramName }[] = [
  { id: "matematika", title: "Matematika", pictogram: "abacus" },
  { id: "cestina", title: "Čeština", pictogram: "books" },
];

export const TOPICS: readonly Topic[] = [
  { id: "pocitani", subject: "matematika", title: "Počítání a záporná čísla", description: "Pořadí operací, závorky, počítání se zápornými čísly.", pictogram: "input-numbers" },
  { id: "zlomky", subject: "matematika", title: "Zlomky", description: "Sčítání, odčítání, násobení a dělení zlomků, krácení.", pictogram: "pie" },
  { id: "desetinna-cisla", subject: "matematika", title: "Desetinná čísla", description: "Počítání s desetinnými čísly.", pictogram: "coin" },
  { id: "procenta", subject: "matematika", title: "Procenta", description: "Část z celku, celek z části, zdražení a sleva.", pictogram: "money-bag" },
  { id: "mocniny", subject: "matematika", title: "Mocniny a odmocniny", description: "Druhá a třetí mocnina, druhá odmocnina, mocniny záporných čísel.", pictogram: "high-voltage" },
  { id: "delitelnost", subject: "matematika", title: "Dělitelnost", description: "Největší společný dělitel a nejmenší společný násobek dvou čísel.", pictogram: "puzzle-piece" },
  { id: "jednotky", subject: "matematika", title: "Převody jednotek", description: "Délka, hmotnost, obsah, objem a čas.", pictogram: "straight-ruler" },
  { id: "pomer", subject: "matematika", title: "Poměr a měřítko", description: "Dělení v poměru, krácení poměru, měřítko mapy.", pictogram: "world-map" },
  { id: "vyrazy", subject: "matematika", title: "Výrazy", description: "Dosazování do výrazů s proměnnou.", pictogram: "brain" },
  { id: "rovnice", subject: "matematika", title: "Rovnice", description: "Lineární rovnice se závorkami i zlomky.", pictogram: "balance-scale" },
  { id: "slovni-ulohy", subject: "matematika", title: "Slovní úlohy", description: "Úměrnost, pohyb, společná práce, čísla.", pictogram: "automobile" },
  { id: "geometrie", subject: "matematika", title: "Geometrie", description: "Obvody a obsahy, úhly, Pythagorova věta, kruh, kvádr.", pictogram: "triangular-ruler" },
  { id: "vyjmenovana", subject: "cestina", title: "Vyjmenovaná slova", description: "I, nebo Y po obojetných souhláskách.", pictogram: "pencil" },
  { id: "shoda", subject: "cestina", title: "Shoda přísudku s podmětem", description: "Koncovky -i, -y, -a v minulém čase.", pictogram: "handshake" },
  { id: "me-mne", subject: "cestina", title: "Mě, nebo mně", description: "Zájmeno já a slova se skupinou mě/mně.", pictogram: "speaking-head" },
  { id: "s-z-vz", subject: "cestina", title: "Předpony s-, z-, vz-", description: "Směr dolů, změna stavu, nebo vzhůru?", pictogram: "airplane" },
  { id: "velka-pismena", subject: "cestina", title: "Velká písmena", description: "Zeměpisná jména, názvy institucí, svátky.", pictogram: "classical-building" },
  { id: "carky", subject: "cestina", title: "Čárky v souvětí", description: "Vedlejší věty, výčty, oslovení, přístavek.", pictogram: "memo" },
  { id: "slovni-druhy", subject: "cestina", title: "Slovní druhy", description: "Deset slovních druhů v různých větách.", pictogram: "books" },
  { id: "pady", subject: "cestina", title: "Pády", description: "Určování pádu podle pádových otázek.", pictogram: "open-book" },
  { id: "vetne-cleny", subject: "cestina", title: "Podmět a přísudek", description: "Základní skladební dvojice.", pictogram: "puzzle-piece" },
  { id: "vyznam", subject: "cestina", title: "Význam slov a frazémy", description: "Synonyma, antonyma, ustálená spojení.", pictogram: "light-bulb" },
];

export const topicById = (id: string) => TOPICS.find((topic) => topic.id === id);

export const ROUND_LENGTH = 10;

/** A round of exercises for a topic: new generated maths tasks, or Czech tasks in a random order without repeats. */
export const buildRound = (topicId: string, level: Level, seed: number, length = ROUND_LENGTH): Exercise[] => {
  const random = createRandom(seed);
  const generator = MATH_GENERATORS[topicId];
  if (generator) {
    const round: Exercise[] = [];
    const seen = new Set<string>();
    for (let attempt = 0; round.length < length && attempt < length * 20; attempt += 1) {
      const exercise = generator(random, level);
      if (seen.has(exercise.id)) continue;
      seen.add(exercise.id);
      round.push({ ...exercise, topic: topicId });
    }
    return round;
  }
  return random.shuffle(CZECH_BANKS[topicId] ?? []).slice(0, length);
};
