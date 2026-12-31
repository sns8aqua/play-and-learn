import '@testing-library/jest-dom/vitest';

// jsdom has no layout; scrolling is a no-op in unit tests (it would only log "not implemented").
if (typeof window !== 'undefined') window.scrollTo = () => {};
