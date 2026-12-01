import '@testing-library/jest-dom';
import { toHaveNoViolations } from 'jest-axe';

// Accessibility assertions: expect(await axe(container)).toHaveNoViolations()
expect.extend(toHaveNoViolations);
