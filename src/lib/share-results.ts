import { QUESTIONS } from "./quiz-questions";

/**
 * Sharing a quiz result as a link: the answers travel in one query parameter, so whoever opens the link sees the
 * same programs and schools. Personal data never goes into the link: no home or location, no support needs, no
 * task or CERMAT results. Values are plain alphanumerics joined with "." and "~", which URLs keep unescaped.
 */
export const SHARE_PARAM = "vysledek";

/** The quick quiz's support question is personal; a shared result always answers it with "none". */
const PRIVATE_QUESTION = "support";
const PRIVATE_DEFAULT = "none";

const validValues = new Map(QUESTIONS.map((question) => [question.id, new Set(question.options.map((option) => option.value))]));

/** "interest.cars~subject.practical~…" from the quick quiz answers (without the support answer). */
export const encodeQuickAnswers = (answers: Readonly<Record<string, string>>): string =>
  QUESTIONS.filter((question) => question.id !== PRIVATE_QUESTION && answers[question.id] !== undefined)
    .map((question) => `${question.id}.${answers[question.id]}`)
    .join("~");

/** Answers from a shared link, or null when the link is broken or incomplete (unknown values are rejected). */
export const decodeQuickAnswers = (value: string): Record<string, string> | null => {
  const answers: Record<string, string> = {};
  for (const pair of value.split("~")) {
    const [questionId = "", answer = "", ...rest] = pair.split(".");
    if (rest.length || questionId === PRIVATE_QUESTION || !validValues.get(questionId)?.has(answer)) return null;
    answers[questionId] = answer;
  }
  answers[PRIVATE_QUESTION] = PRIVATE_DEFAULT;
  return QUESTIONS.every((question) => question.id in answers) ? answers : null;
};

/** The current page with the result in the share parameter (other parameters dropped). */
export const shareUrl = (encoded: string, href = window.location.href) => {
  const url = new URL(href);
  url.hash = "";
  // Set directly: URLSearchParams would escape "~" as %7E, which only makes the link harder to read.
  url.search = `?${SHARE_PARAM}=${encodeURIComponent(encoded).replaceAll("%7E", "~")}`;
  return url.toString();
};

/** The shared result in the current address, if any. */
export const sharedParam = (href = window.location.href) => new URL(href).searchParams.get(SHARE_PARAM);

/**
 * Opens the system share sheet where there is one (phones), otherwise copies the link. Returns a short message
 * for the page, or "" when the student closed the share sheet.
 */
export const shareLink = async (title: string, url: string): Promise<string> => {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text: "Můj výsledek testu zájmů na jaknaskolu.cz", url });
      return "";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "";
      // Fall through to copying when sharing is not allowed here.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "✓ Odkaz na výsledek je zkopírovaný. Vlož ho do zprávy nebo e-mailu.";
  } catch {
    window.prompt("Zkopíruj si odkaz na výsledek:", url);
    return "";
  }
};
