import { defineConfig } from 'tsup';

// Compat script tags load after date3.global.js and use its core instead of bundling a second copy.
const coreGlobal = {
    name: 'core-global',
    setup(build: { onResolve: Function; onLoad: Function }) {
        build.onResolve({ filter: /\/(core\/\w+|i18n)$|^\.\/dates$/ }, () => ({ path: 'core', namespace: 'core-global' }));
        build.onLoad({ filter: /.*/, namespace: 'core-global' }, () => ({ contents: 'export const { Date3, ISO, formatDate, parseDate, toDate, momentFormat, dateObject, compatMode, plainFooter } = window.Date3;' }));
    },
};

const shared = { target: 'es2021', sourcemap: true, minify: true } as const;

export default defineConfig([
    {
        ...shared,
        entry: { index: 'src/index.ts', auto: 'src/auto.ts', element: 'src/element.ts', 'frameworks/react': 'src/frameworks/react.tsx', 'frameworks/vue': 'src/frameworks/vue.ts', 'frameworks/alpine': 'src/frameworks/alpine.ts', 'frameworks/svelte': 'src/frameworks/svelte.ts', 'frameworks/jquery': 'src/frameworks/jquery.ts', 'compat/datepicker': 'src/compat/datepicker.ts', 'compat/daterangepicker': 'src/compat/daterangepicker.ts', 'compat/datetimepicker': 'src/compat/datetimepicker.ts', 'compat/clockpicker': 'src/compat/clockpicker.ts' },
        format: ['esm'],
        dts: true,
        splitting: true,
        clean: true,
        external: ['react', 'react/jsx-runtime', 'vue'],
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
        entry: {
            'date3.compat.datepicker': 'src/global-compat-datepicker.ts',
            'date3.compat.daterangepicker': 'src/global-compat-daterangepicker.ts',
            'date3.compat.datetimepicker': 'src/global-compat-datetimepicker.ts',
            'date3.compat.clockpicker': 'src/global-compat-clockpicker.ts',
        },
        format: ['iife'],
        esbuildPlugins: [coreGlobal],
        outExtension: () => ({ js: '.js' }),
    },
]);
