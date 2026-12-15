import Stiknex from './stiknex.js';

export const { configure, svgUrl, pngUrl, cssUrl, fetchSvg, getSvg, transform, peek, search, sets, scan } = Stiknex;

export async function loadLottie(container, idOrUrl, opts = {}) {
  const url = /^https?:\/\//.test(idOrUrl)
    ? idOrUrl
    : `${Stiknex.configure().cdn}/api/lottie/${idOrUrl.replace(':', '/')}`;
  const [{ default: lottie }, animationData] = await Promise.all([
    import('lottie-web/build/player/lottie_light'),
    fetch(url).then((r) => { if (!r.ok) throw new Error('Stiknex Lottie ' + r.status); return r.json(); }),
  ]);
  return lottie.loadAnimation({ container, renderer: 'svg', loop: true, autoplay: true, animationData, ...opts });
}

export default Stiknex;
