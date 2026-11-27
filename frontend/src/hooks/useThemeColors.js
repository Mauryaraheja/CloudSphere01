import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

/** Resolved CSS colour tokens, for libraries (Recharts) that need literal colours. */
export function useThemeColors() {
  const { theme } = useTheme();
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    const read = (n) => cs.getPropertyValue(`--${n}`).trim();
    return { fg: read('fg'), muted: read('muted'), faint: read('faint'), line: read('line'), surface: read('surface'), crit: read('crit') };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
}
