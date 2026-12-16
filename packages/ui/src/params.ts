// Pages are configured through URL parameters, e.g. when embedded in an
// LMS: each sets the starting value of a control.

export const getParam = (name: string): string | null =>
  new URLSearchParams(window.location.search).get(name);

export const getNumberParam = (
  name: string,
  fallback: number,
  { min = -Infinity, max = Infinity }: { min?: number; max?: number } = {},
) => {
  const value = Number(getParam(name) ?? NaN);
  return Number.isFinite(value) && value >= min && value <= max
    ? value
    : fallback;
};

// One of a fixed set of values, or the fallback
export const getChoiceParam = <T extends string>(
  name: string,
  choices: readonly T[],
  fallback: T,
): T => {
  const value = getParam(name);
  return choices.includes(value as T) ? (value as T) : fallback;
};

// Comma-separated numbers, e.g. "330,90" or "330,90,180"
export const getNumbersParam = (name: string): number[] | null => {
  const parts = getParam(name)?.split(",").map(Number);
  return parts?.length && parts.every(Number.isFinite) ? parts : null;
};

export type EmbedParams = Record<string, string | number | undefined>;

// The URL of this page with the given settings as parameters
export const embedUrl = (
  params: EmbedParams,
  path = window.location.pathname,
) => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(name, String(value));
  }
  const search = query.toString();
  return `${window.location.origin}${path}${search ? `?${search}` : ""}`;
};
