// Sets the "dark" class on <html> before the first paint, so the page never flashes the wrong theme.
// Render it inside <head>. The stored choice wins; otherwise the OS preference is used.

export const THEME_STORAGE_KEY = "bm-theme";

const script = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark",t==="dark")}catch(e){}})()`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
