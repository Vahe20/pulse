import { useEffect, useState } from "react";

export function useWorkspaceTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(localStorage.getItem("pulse-theme") === "dark");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggleTheme() {
    localStorage.setItem("pulse-theme", dark ? "light" : "dark");
    setDark(!dark);
  }

  return { dark, toggleTheme };
}
