/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Comme"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Bebas Neue"', 'Impact', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#EAEAEA',
        strip: '#D9D9D9',
        navy: {
          DEFAULT: '#2C3E50',
          dark: '#22303E',
          light: '#3A4F63',
        },
        brand: {
          DEFAULT: '#008675',
          dark: '#006E60',
          darker: '#005B50',
          light: '#26A69A',
          mint: '#2BB39E',
          soft: '#E0F2F1',
        },
        kpi: {
          green: '#7CB342',
          'green-dark': '#689F38',
          orange: '#F5A623',
          'orange-dark': '#E09214',
          teal: '#26A69A',
          'teal-dark': '#00897B',
        },
      },
    },
  },
  plugins: [],
};
