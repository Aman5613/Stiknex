import type { HTMLAttributes, ReactElement } from 'react';
export interface IconProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  /** "set:name", e.g. "line:home" or "brand:github" */
  name: string;
  size?: number | string;
  color?: string;
  strokeWidth?: number | string;
  title?: string;
}
export function Icon(props: IconProps): ReactElement;
export default Icon;
