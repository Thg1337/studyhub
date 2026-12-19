/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Geist Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace']
      },
      colors: {
        paper: {
          DEFAULT: '#f7f4ee',
          raised: '#fdfbf7',
          subtle: '#efe9df'
        },
        ink: {
          DEFAULT: '#1f1b16',
          muted: '#5e554a',
          faint: '#7b7266'
        },
        ember: {
          DEFAULT: '#b85c3c',
          soft: '#f3e7e2'
        }
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31,27,22,0.05)',
        card: '0 8px 24px rgba(31,27,22,0.06)'
      },
      borderRadius: {
        'xl': '12px',
        '2xl': '16px',
        '3xl': '20px'
      }
    },
  },
  plugins: [],
}
