// 主页：主视觉、回顾历史、自由编排、档案馆。不依赖人物与地图数据，先于其余部分运行
const $ = (s, r = document) => r.querySelector(s), root = $('#v-home'), calm = matchMedia('(prefers-reduced-motion: reduce)'), how = () => calm.matches ? 'auto' : 'smooth';
/** 首屏的画已经到手（或取不到），这时才轮到人物和地图数据 */
export const settled = $('.hm-art img', root).decode().catch(() => 0).then(() => { root.classList.add('on'); });
root.addEventListener('click', e => { if (e.target.closest('[data-h=past]')) $('#h-past').scrollIntoView({ behavior: how() }); });
/** 进出主页；已经在主页又点了首页，就回到顶部 */
export function homeShow(on, top) { if (top) root.scrollTo({ top: 0, behavior: how() }); }
