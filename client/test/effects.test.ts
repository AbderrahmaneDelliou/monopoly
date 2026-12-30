import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const SOURCE = new URL('../src/', import.meta.url);

/**
 * React calls whatever an effect returns when the component goes away. Browser functions that returned nothing may return
 * a promise one day, as `scrollTo` does now, and then the whole page breaks. Types cannot see that.
 */
it('has no effect that returns the result of a call by accident', () => {
  const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name));
  expect(files.length).toBeGreaterThan(0);
  const risky = files.filter((name) => /use(Layout)?Effect\(\s*\(\) =>(?!\s*(?:\{|void\b))/.test(readFileSync(new URL(name, SOURCE), 'utf8')));
  expect(risky).toEqual([]);
});
