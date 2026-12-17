/**
 * Picks one of the page backgrounds at random. The styles for each are in style.css.
 * It's a function to call, not an import that runs on its own, because package.json says that only CSS files
 * have side effects, so a build would drop an import made only to run it.
 */
export function pickTheme() {
  const themes = ['space', 'forest', 'city', 'sunset'];
  document.documentElement.dataset.theme = themes[Math.floor(Math.random() * themes.length)];
}
