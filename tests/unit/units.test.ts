import { expect, it } from 'vitest';
import { units } from '../../src/lib/units';
it('joins figures to their units and nothing else', () => {
  expect(units('640 × 480 · 12 µm')).toBe('640\u00a0×\u00a0480 · 12\u00a0µm');
  expect(units('60 Hz, 4 hours of video, up to 8 models')).toBe('60\u00a0Hz, 4\u00a0hours of video, up to 8 models');
});
