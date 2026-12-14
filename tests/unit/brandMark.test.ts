import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// SRS-LAY-071: one mark for the app and its website.
const read = (p: string) => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../..', p), 'utf8').trim();

describe('brand mark (SRS-LAY-071)', () => {
  it('the favicon is the family Roadmap mark', () => {
    expect(read('public/favicon.svg')).toBe(read('site/family/marks/roadmap.svg'));
  });

  it('the add-in SVG icon is the family Roadmap mark', () => {
    expect(read('public/assets/icon-32.svg')).toBe(read('site/family/marks/roadmap.svg'));
  });

  it('the family mark is the rose milestone tile', () => {
    const mark = read('site/family/marks/roadmap.svg');
    expect(mark).toContain('fill="#be3468"');
    expect(mark).toContain('M3.5 5.5h8M8 11h7');
    expect(mark).toContain('M18.5 13.2l4.3 4.3-4.3 4.3-4.3-4.3z');
  });

  it('the app symbol draws the same glyph as the family mark', () => {
    const logo = read('src/app/BrandLogo.tsx');
    expect(logo).toContain('d="M3.5 5.5h8M8 11h7"');
    expect(logo).toContain('d="M18.5 13.2l4.3 4.3-4.3 4.3-4.3-4.3z"');
  });
});
