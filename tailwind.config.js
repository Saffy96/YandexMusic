/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#172033',
        primary: '#246bfd',
        canvas: '#f5f7fb',
      },
      boxShadow: { card: '0 12px 36px rgba(23, 32, 51, 0.08)' },
    },
  },
  plugins: [],
};
