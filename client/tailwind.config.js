/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0f172a',
        surface: '#1e293b',
        border: '#334155',
        accent: '#6366f1',
        'accent-hover': '#4f46e5',
        muted: '#94a3b8',
      },
    },
  },
  plugins: [],
};
