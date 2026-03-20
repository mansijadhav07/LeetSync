import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        easy: '#22c55e',
        medium: '#fbbf24',
        hard: '#ef4444',
        slate: {
          900: '#0f172a',
          700: '#334155',
          500: '#64748b',
        },
      },
      fontFamily: {
        heading: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
