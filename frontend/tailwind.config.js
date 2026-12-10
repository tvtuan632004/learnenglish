/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { paper: '#FCFBF8', ivory: '#F2F1EC', forest: '#35664F', sage: '#E9EEE5', ink: '#272D29' } } },
  plugins: [],
}
