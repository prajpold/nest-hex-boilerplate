import ms, { StringValue } from "ms";

/** Parses a lifetime such as "15m" or "7d" to milliseconds. Returns null when it is not valid. */
export function parseLifetime(value: string): number | null {
  try {
    const milliseconds = ms(value as StringValue);
    return Number.isFinite(milliseconds) && milliseconds > 0 ? milliseconds : null;
  } catch {
    return null; // ms throws on an empty and on a very long string
  }
}
