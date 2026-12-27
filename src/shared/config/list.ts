/** Splits a comma-separated value and drops empty items. */
export const parseList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
