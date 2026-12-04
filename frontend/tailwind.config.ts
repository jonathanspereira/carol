import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sophisticated green primary + neutrals
        brand: {
          50: '#eef5f0', 100: '#d7e9dd', 200: '#b3d4bf', 300: '#86b89a', 400: '#5a9c79',
          500: '#3f8a63', 600: '#2f6f4f', 700: '#265940', 800: '#1f4634', 900: '#1a3a2b'
        },
        ink: { DEFAULT: '#0f172a', muted: '#64748b', subtle: '#94a3b8' },
        surface: { DEFAULT: '#ffffff', subtle: '#f8faf9', muted: '#f1f5f3' },
        line: { DEFAULT: '#e5e7eb', strong: '#d1d5db' },
        success: '#15803d', warning: '#b45309', danger: '#b91c1c', info: '#1d4ed8'
      },
      borderRadius: { xs: '4px', sm: '6px', md: '10px', lg: '14px', xl: '20px' },
      boxShadow: { card: '0 1px 2px rgba(15,23,42,0.04), 0 1px 3px rgba(15,23,42,0.06)', pop: '0 10px 30px rgba(15,23,42,0.12)' },
      spacing: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px', 8: '32px', 10: '40px', 12: '48px' },
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'] }
    }
  },
  plugins: []
};
export default config;
