/** Picks one of the page backgrounds at random. The styles for each are in style.css. */
const themes = ['space', 'forest', 'city', 'sunset'];
document.documentElement.dataset.theme = themes[Math.floor(Math.random() * themes.length)];
