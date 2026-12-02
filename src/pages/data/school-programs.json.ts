import type { APIRoute } from "astro";
import { catalogPrograms, schools } from "../../data/schools";
import extrasData from "../../data/school-extras.json";
import { extrasSourceFrom, programSpecializations } from "../../lib/school-extras";

export const prerender = true;

const extras = extrasSourceFrom(extrasData).schools;

/** Programs per school; current programs carry the school's own specializations (ŠVP) when they add something. */
export const GET: APIRoute = () =>
  Response.json(Object.fromEntries(schools.map((school) => [
    school.id,
    catalogPrograms(school.programs).map((program) => {
      const specializations = program.isPhasingOut ? [] : programSpecializations(extras[school.id], program.code, program.name);
      return specializations.length ? { ...program, specializations } : program;
    }),
  ])));
