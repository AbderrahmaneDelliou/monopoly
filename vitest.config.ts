import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['{shared,server,scripts}/test/**/*.test.ts'] },
});
