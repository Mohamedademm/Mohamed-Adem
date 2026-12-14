/** @type {import('tailwindcss').Config} */
const v = (name) => `var(--${name})`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('color-bg'),
        'bg-elevated': v('color-bg-elevated'),
        surface: v('color-surface'),
        border: v('color-border'),
        text: v('color-text'),
        muted: v('color-text-muted'),
        accent: v('color-accent'),
        'accent-contrast': v('color-accent-contrast'),
        indigo: v('color-indigo'),
        success: v('color-success'),
        warning: v('color-warning'),
        danger: v('color-danger'),
        info: v('color-info'),
        focus: v('color-focus'),
        nav: v('color-nav'),
        'nav-sticky': v('color-nav-sticky'),
        footer: v('color-footer'),
        button: v('color-button'),
        'button-hover': v('color-button-hover'),
      },
      backgroundImage: { body: v('gradient-body'), 'section-overlay': v('section-overlay') },
      fontFamily: { display: [v('font-display')], body: [v('font-body')], mono: [v('font-mono')] },
      borderRadius: { xs: v('radius-xs'), sm: v('radius-sm'), md: v('radius-md'), lg: v('radius-lg') },
      boxShadow: { card: v('shadow-card'), 'card-hover': v('shadow-card-hover'), sm: v('shadow-sm'), md: v('shadow-md'), halo: v('halo-accent'), 'halo-indigo': v('halo-indigo') },
      transitionDuration: { fast: v('duration-fast'), base: v('duration-base'), slow: v('duration-slow') },
      transitionTimingFunction: { out: v('ease-out'), 'in-out': v('ease-in-out') },
      minHeight: { touch: v('touch-min') },
      minWidth: { touch: v('touch-min') },
    },
  },
  plugins: [],
};
