import type { SchoolProgramsById } from "../school-data";
import { specializationActivities } from "../specialization-interests";
import type { SpecializationVariant, SpecializationVariants } from "./recommend";

/**
 * The detailed quiz's view of the schools' specializations: per program code, the distinct things they are about.
 * Names with the same activities form one variant ("Informatika", "Aplikace IT"); names no rule recognises are left
 * out, they cannot tell the quiz anything.
 */
export const specializationVariants = (programsById: Readonly<SchoolProgramsById>): SpecializationVariants => {
  const byCode = new Map<string, Map<string, { names: string[]; activities: SpecializationVariant["activities"] }>>();
  for (const programs of Object.values(programsById)) {
    for (const program of programs) {
      if (program.isPhasingOut) continue;
      for (const name of program.specializations ?? []) {
        const activities = specializationActivities(name);
        if (activities.length === 0) continue;
        const key = [...activities].sort().join(",");
        const variants = byCode.get(program.code) ?? new Map();
        byCode.set(program.code, variants);
        const variant = variants.get(key) ?? { names: [], activities };
        variants.set(key, variant);
        if (!variant.names.includes(name)) variant.names.push(name);
      }
    }
  }
  return Object.fromEntries([...byCode].map(([code, variants]) => [code, [...variants.values()]]));
};

const normalized = (name: string) => name.toLocaleLowerCase("cs").trim();

/** The school's specializations of a program that are among the wanted names (case ignored), in the school's order. */
export const matchingSpecializations = (own: readonly string[] | undefined, wanted: readonly string[]): string[] => {
  if (!own?.length || wanted.length === 0) return [];
  const keys = new Set(wanted.map(normalized));
  return own.filter((name) => keys.has(normalized(name)));
};
