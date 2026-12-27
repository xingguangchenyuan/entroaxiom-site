import { createContext, useContext } from 'react';

interface PaletteApi {
  open: () => void;
  close: () => void;
}

export const PaletteContext = createContext<PaletteApi | null>(null);

export function usePalette(): PaletteApi {
  const palette = useContext(PaletteContext);
  if (!palette) throw new Error('usePalette 必须在 PaletteProvider 内使用');
  return palette;
}
