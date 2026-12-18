/** @type {import('tailwindcss').Config} */
const themed = (v) => `rgb(var(--${v}) / <alpha-value>)`;

module.exports = {
  content: ['./index.html', './assets/app.js', './assets/plantillas.js', './assets/koko.js', './assets/carta.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        primary: themed('primary'),
        'on-primary': themed('on-primary'),
        accent: themed('accent'),
        'on-accent': themed('on-accent'),
        page: themed('page')
      },
      boxShadow: {
        card: '0 1px 2px rgb(15 23 42 / 0.04), 0 4px 16px -4px rgb(15 23 42 / 0.08)',
        lift: '0 8px 30px -8px rgb(15 23 42 / 0.25)'
      }
    }
  },
  plugins: []
};
