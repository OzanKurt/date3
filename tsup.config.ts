import { defineConfig } from 'tsup';

// Compat script tags load after date3.global.js and use its core instead of bundling a second copy.
const coreGlobal = {
    name: 'core-global',
    setup(build: { onResolve: Function; onLoad: Function }) {
        build.onResolve({ filter: /\/(core\/\w+|i18n)$/ }, (a: { path: string }) => ({ path: a.path, namespace: 'core-global' }));
        build.onLoad({ filter: /.*/, namespace: 'core-global' }, () => ({ contents: 'export const { Date3, ISO, formatDate, parseDate } = window.Date3;' }));
    },
};

const shared = { target: 'es2021', sourcemap: true, minify: true } as const;

export default defineConfig([
    {
        ...shared,
        entry: { index: 'src/index.ts', 'frameworks/jquery': 'src/frameworks/jquery.ts', 'compat/datepicker': 'src/compat/datepicker.ts' },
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
    {
        ...shared,
        entry: { 'date3.compat.datepicker': 'src/global-compat-datepicker.ts' },
        format: ['iife'],
        esbuildPlugins: [coreGlobal],
        outExtension: () => ({ js: '.js' }),
    },
]);
