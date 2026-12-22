import { defineConfig } from 'vitest/config';

// A zone with DST so date math tests meet the hard cases.
process.env.TZ = 'Europe/Berlin';

export default defineConfig({
    // The Angular directive uses Angular's legacy decorators, as ngc compiles it.
    oxc: { decorator: { legacy: true } },
    test: {
        environment: 'jsdom',
        include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
        globals: true,
    },
});
