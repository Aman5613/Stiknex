import type { HTMLAttributes, ReactElement } from 'react';

export type CommonIconName =
  | 'line:home' | 'line:search' | 'line:download' | 'line:upload' | 'line:settings'
  | 'line:user' | 'line:heart' | 'line:star' | 'line:check' | 'line:x'
  | 'line:arrow-right' | 'line:arrow-left' | 'line:menu' | 'line:copy' | 'line:trash'
  | 'line:mail' | 'line:bell' | 'line:calendar' | 'line:clock' | 'line:lock'
  | 'brand:github' | 'brand:google' | 'brand:react' | 'brand:whatsapp' | 'brand:youtube'
  | (string & {});

export interface IconProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  /** Icon ID in `"set:name"` format, e.g. `"line:home"` or `"brand:github"`. Browse all: https://stiknex.site/icon/icons */
  name: CommonIconName;
  size?: number | string;
  color?: string;
  strokeWidth?: number | string;
  lottie?: boolean;
  title?: string;
}

export function LottieIcon(props: Omit<IconProps, 'color' | 'strokeWidth' | 'lottie'> & { loop?: boolean; autoplay?: boolean }): ReactElement;
export function Icon(props: IconProps): ReactElement;
export default Icon;
