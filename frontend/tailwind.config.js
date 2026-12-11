/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { paper: 'var(--paper)', ivory: 'var(--ivory)', forest: 'var(--forest)', sage: 'var(--sage)', ink: 'var(--ink)' } } },
  plugins: [],
}
