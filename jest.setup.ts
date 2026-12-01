import '@testing-library/jest-dom';
import { toHaveNoViolations } from 'jest-axe';

// Accessibility assertions: expect(await axe(container)).toHaveNoViolations()
expect.extend(toHaveNoViolations);

// jsdom lacks these; cmdk (Combobox) and Radix popper measure and scroll items.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}
