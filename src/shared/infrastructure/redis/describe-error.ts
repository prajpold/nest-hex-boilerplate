/** The reason of an error for a log. An error of a refused connection can have only a code. */
export const describeError = (error: unknown): string => {
  const { message, code } = error as Partial<NodeJS.ErrnoException>;
  return message || code || String(error);
};
