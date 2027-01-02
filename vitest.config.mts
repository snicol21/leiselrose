import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts', 'tests/int/**/*.int.spec.ts'],
          exclude: ['tests/unit/search-typing.test.ts', 'tests/unit/fixed-chrome-idle.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'happy-dom',
          environment: 'happy-dom',
          include: ['tests/unit/search-typing.test.ts', 'tests/unit/fixed-chrome-idle.test.ts'],
        },
      },
    ],
  },
})
