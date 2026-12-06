/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Kaigi uses .btn.outline / .badge.* component classes; keep Tailwind utilities from colliding with them.
  blocklist: ['outline', 'invisible', 'collapse'],
  theme: {
    extend: {
      colors: {
        ink: '#131517',
        muted: '#737577',
        line: '#EBECED',
        line2: '#DCDDDE',
        fill: '#F4F5F6',
        fill2: '#ECEDEE',
        cta: '#333537',
        going: { bg: '#E7F6EC', fg: '#157A3B' },
        pending: { bg: '#FFF3E0', fg: '#9A5B00' },
        invited: { bg: '#EAF1FF', fg: '#2357C6' },
        danger: { bg: '#FDE8E8', fg: '#B42318' }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        display: ['"Bricolage Grotesque"', 'Inter', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace']
      }
    }
  },
  plugins: []
};
