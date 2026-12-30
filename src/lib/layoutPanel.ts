/**
 * Layout control panels are a local authoring tool. Production builds
 * omit them so every visitor gets the CSS defaults in `global.css`.
 */
export const showLayoutPanel = import.meta.env.DEV;
