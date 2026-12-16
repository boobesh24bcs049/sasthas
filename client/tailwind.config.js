/** @type {import('tailwindcss').Config} */
export default {
  content: { relative: true, files: ['./index.html', './src/**/*.{js,jsx}'] },
  theme: { extend: { colors: { cream: '#FAF8F5', mint: '#CFE5E0', sky: '#DCE8F0', peach: '#F2C9B8', blush: '#F4C6CF', gold: '#C9A55C', charcoal: '#3B3A3E', walnut: '#8A5A3B', maroon: '#6B1F2A' } } },
  plugins: [],
};
