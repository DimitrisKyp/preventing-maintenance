// Plain module (no "use client"): a Server Component importing from a
// "use client" file gets client *references*, not values, so shared
// constants like the script text must live here.

export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "theme";

/**
 * Runs in <head> before first paint (see the root layout): applies the saved
 * theme, or the OS preference, so dark-mode users never see a white flash.
 * Kept tiny and dependency-free on purpose; try/catch covers blocked storage.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
