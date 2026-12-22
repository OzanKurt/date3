import { defineConfig } from 'tsup';

export default defineConfig({
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    target: 'es2021',
    sourcemap: true,
    minify: true,
    dts: true,
    splitting: true,
    clean: true,
});
