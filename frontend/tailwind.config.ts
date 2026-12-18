import type { Config } from 'tailwindcss';

const lpToken = (name: string) => `rgb(var(--lp-${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#F8F9FB',
        lp: Object.fromEntries(
          [
            'bg', 'surface', 'subtle', 'hover', 'ink', 'ink-hover', 'inverse',
            'body', 'muted', 'line', 'beige', 'highlight', 'success',
            'success-soft', 'indigo', 'indigo-soft', 'info', 'info-soft',
            'warn', 'warn-soft', 'mint-soft', 'accent', 'go',
          ].map((n) => [n, lpToken(n)]),
        ),
        ink: {
          950: '#111318',
          900: '#1D2026',
          700: '#344054',
          500: '#667085',
          400: '#98A2B3',
        },
        paygreen: {
          50: '#ECFDF3',
          100: '#D1FADF',
          500: '#18B418',
          600: '#149E14',
          700: '#15803D',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'Plus Jakarta Sans',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
        serif: [
          'Plus Jakarta Sans',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
