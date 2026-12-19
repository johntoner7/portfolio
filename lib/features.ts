/*
 * Feature flags. Each is off unless its environment variable is set to
 * "true", so an unfinished feature ships dark and can be tried locally by
 * adding the variable to .env.local.
 */
export const features = {
  /**
   * Kicking the football about the 3D room, and its keepy-uppies mode.
   * Off: the football is only its project panel, as before.
   * Try it locally with VITE_ENABLE_FOOTBALL=true.
   */
  football: import.meta.env.VITE_ENABLE_FOOTBALL === "true",
} as const;
