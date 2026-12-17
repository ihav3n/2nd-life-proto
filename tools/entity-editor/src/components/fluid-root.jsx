import { FluidProvider } from '@/lib/fluid-provider';
import { hugeiconsIcons } from '@/lib/icons-hugeicons';

export function FluidRoot({ children }) {
  return <FluidProvider shape="pill" size="default" icons={hugeiconsIcons}>{children}</FluidProvider>;
}
