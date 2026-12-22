import { defineConfig } from 'tsup';

const shared = { target: 'es2021', sourcemap: true, minify: true } as const;

export default defineConfig([
    {
        ...shared,
        entry: { index: 'src/index.ts', 'frameworks/jquery': 'src/frameworks/jquery.ts' },
        format: ['esm'],
        dts: true,
        splitting: true,
        clean: true,
        esbuildOptions(o) {
            o.chunkNames = 'chunks/[name]-[hash]';
        },
    },
    {
        ...shared,
        entry: { date3: 'src/global.ts' },
        format: ['iife'],
        globalName: 'Date3',
        footer: { js: 'Date3=Date3.default;' },
    },
]);
