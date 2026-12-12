/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          ice: '#EFF6FF',
          cyan: '#06B6D4',
          indigo: '#4F46E5',
          purple: '#7C3AED',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 30px rgba(30, 41, 59, 0.06)',
        glow: '0 10px 40px rgba(6, 182, 212, 0.18)',
      },
    },
  },
  plugins: [],
};
