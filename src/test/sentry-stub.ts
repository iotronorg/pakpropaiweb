/** Jest stand-in for @sentry/nextjs (its package exports don't resolve under jsdom; tests must not report anyway). */
export const setUser = jest.fn();
export const captureException = jest.fn();
export const init = jest.fn();
