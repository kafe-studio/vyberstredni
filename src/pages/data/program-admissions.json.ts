import type { APIRoute } from "astro";
import { cermatFor, cermatInfo } from "../../data/cermat";
import { schools } from "../../data/schools";
import type { ProgramAdmissionsData } from "../../lib/pilot/offers";

export const prerender = true;

/**
 * Lets the pilot quiz tell a program that really admitted students from one that is only registered in the MŠMT
 * register (a registered program may not open in a given year).
 */
export const GET: APIRoute = () => {
  const admitted: Record<string, string[]> = {};
  for (const school of schools) {
    const codes = Object.entries(cermatFor(school.id)?.admission ?? {})
      .filter(([, admission]) => admission.admitted > 0)
      .map(([code]) => code);
    if (codes.length) admitted[school.id] = codes;
  }
  const data: ProgramAdmissionsData = { year: Number(cermatInfo.year), source: cermatInfo.admissionSource, admitted };
  return Response.json(data);
};
