// Thin wrappers so the icons pages (written with absolute paths like "/icons") live under /icon/* inside Stiknex.
import { forwardRef } from 'react';
import { Link as RLink, NavLink as RNavLink, useNavigate as useRNavigate } from 'react-router-dom';

export const BASE = '/icon';
export const withBase = (to) => {
  if (typeof to !== 'string') return to;
  if (!to.startsWith('/') || to.startsWith(BASE + '/') || to === BASE) return to;
  return to === '/' ? BASE : BASE + to;
};
export const Link = forwardRef(function Link({ to, ...p }, ref) { return <RLink ref={ref} to={withBase(to)} {...p} />; });
export const NavLink = forwardRef(function NavLink({ to, ...p }, ref) { return <RNavLink ref={ref} to={withBase(to)} {...p} />; });
export function useNavigate() {
  const nav = useRNavigate();
  return (to, opts) => nav(typeof to === 'number' ? to : withBase(to), opts);
}
export { useSearchParams, useLocation } from 'react-router-dom';
