// Spring-in / quick-out for overlay panels. Reduced motion: no transform, the backdrop fade is enough.
export const panelMotion = (reduced: boolean) =>
  reduced
    ? {}
    : {
        initial: { opacity: 0, y: 14, scale: 0.97 },
        animate: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring' as const, stiffness: 420, damping: 34 } },
        exit: { opacity: 0, y: 6, scale: 0.985, transition: { duration: 0.15 } },
      }
