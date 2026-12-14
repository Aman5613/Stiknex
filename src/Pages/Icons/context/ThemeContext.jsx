// Uses the main Stiknex theme (one dark-mode switch for the whole site).
import { useAppContext } from '../../../context/AppContext.jsx';

export function useTheme() {
  const { darkMode, toggleDarkMode } = useAppContext();
  return { dark: !!darkMode, toggle: toggleDarkMode };
}
export const ThemeProvider = ({ children }) => children;
