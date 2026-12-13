import { icon } from "./icons";
import { escapeHtml, type CatalogProgram, type SchoolProgramsById } from "./school-data";

/** One specialization of a program and how many schools offer it. */
export type SpecializationCount = { name: string; schools: number };

const keyOf = (name: string) => name.toLocaleLowerCase("cs").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[-–—]/g, " ").replace(/\s+/g, " ").trim();

/**
 * Per program code: the schools' specializations (current programs only), most common first. Spellings differing only
 * in case, accents or dashes count as one (the first spelling is shown).
 */
export const specializationCounts = (programsById: Readonly<SchoolProgramsById>): Map<string, SpecializationCount[]> => {
  const byCode = new Map<string, Map<string, { name: string; schools: Set<string> }>>();
  for (const [schoolId, programs] of Object.entries(programsById)) {
    for (const program of programs) {
      if (program.isPhasingOut) continue;
      for (const name of program.specializations ?? []) {
        const names = byCode.get(program.code) ?? new Map();
        byCode.set(program.code, names);
        const entry = names.get(keyOf(name)) ?? { name, schools: new Set<string>() };
        names.set(keyOf(name), entry);
        entry.schools.add(schoolId);
      }
    }
  }
  return new Map([...byCode].map(([code, names]) => [
    code,
    [...names.values()]
      .map((entry) => ({ name: entry.name, schools: entry.schools.size }))
      .sort((left, right) => right.schools - left.schools || left.name.localeCompare(right.name, "cs")),
  ]));
};

/** "1 škola", "3 školy", "12 škol". */
const schoolsLabel = (count: number) => `${count} ${count === 1 ? "škola" : count > 1 && count < 5 ? "školy" : "škol"}`;

/**
 * A closed "Zaměření na školách (N)" box listing a program's specializations with their school counts, or "" when
 * the program has none. `highlight` marks names to stress (e.g. those fitting the student's answers).
 */
export const specializationDetailsHtml = (items: readonly SpecializationCount[] | undefined, highlight: readonly string[] = []) => {
  if (!items?.length) return "";
  const stressed = new Set(highlight.map(keyOf));
  const chips = items.map((item) => {
    const on = stressed.has(keyOf(item.name));
    return `<li class="rounded-full ${on ? "bg-lime/60 font-bold" : "bg-muted"} px-2.5 py-0.5 text-xs text-ink">${escapeHtml(item.name)} <span class="text-muted-foreground">· ${schoolsLabel(item.schools)}</span></li>`;
  }).join("");
  return `<details class="specialization-details mt-2 text-sm">
    <summary class="cursor-pointer font-semibold text-primary">${icon("target")} Zaměření na školách (${items.length})</summary>
    <ul class="mt-2 flex flex-wrap gap-1.5">${chips}</ul>
  </details>`;
};

/** A school's own programs with their specializations, as an expandable list for a school card. */
export const schoolProgramsDetailsHtml = (programs: readonly CatalogProgram[], summary: string) => {
  const current = programs.filter((program) => !program.isPhasingOut);
  if (current.length === 0) return "";
  const rows = current.map((program) => `<li><span class="font-semibold text-ink">${escapeHtml(program.name)}</span> <span class="text-xs text-muted-foreground">${escapeHtml(program.code)}</span>${program.specializations?.length
    ? `<span class="block text-xs text-ink/80">${icon("target")} ${escapeHtml(program.specializations.join(", "))}</span>`
    : ""}</li>`).join("");
  return `<details class="specialization-details mt-2 text-sm">
    <summary class="cursor-pointer font-semibold text-primary">${escapeHtml(summary)}</summary>
    <ul class="mt-2 space-y-1">${rows}</ul>
  </details>`;
};
