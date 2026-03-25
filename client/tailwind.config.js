/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        poly: {
          bg: '#0d0f14',
          surface: '#161b22',
          border: '#21262d',
          accent: '#00d4aa',
          accentDark: '#00a885',
          text: '#e6edf3',
          muted: '#7d8590',
          green: '#3fb950',
          red: '#f85149',
          yellow: '#d29922',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};
