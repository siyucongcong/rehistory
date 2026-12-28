// 人物 → 推演用角色：把八维能力、四维性情、特质折算成引擎系数
import { clamp } from './rng.js';

export const ABI = ['武力', '统率', '智谋', '内政', '魅力', '识人', '革新', '仁德'];
export const PER = ['进取', '坚韧', '猜忌', '奢靡'];
export const FX = { 农: '农业人口', 财: '国库岁入', 商: '工商交通', 军: '军力', 吏: '吏治', 集: '集权', 民: '民心', 文: '文教', 融: '融合' };

/** p 为人物库记录（或自拟人物）；now 为该人物“自己的历史年份”，用于推算年龄。 */
export function actor(p, now) {
  const [wu, tong, zhi, nei, mei, shi, ge, ren] = p.abi, [jin, jian, cai, she] = p.per, tr = new Set(p.tr || []);
  const a = { id: p.id, n: p.n, src: p, wu, tong, zhi, nei, mei, shi, ge, ren, jin, jian, cai, she, tr, sig: p.sig || null, role: p.role, born: p.y[0], died: p.y[1], gen: 0, loyal: 60, fake: !!p.fake, sx: p.sx };
  a.gen = clamp(.6 * tong + .25 * zhi + .15 * wu + (tr.has('用兵如神') ? 3 : 0) - (tr.has('拙于用兵') ? 8 : 0), 1, 101); a.now = now; return a;
}
/** 自然寿数：善终者照史实；死于非命者若换一番际遇，可望得享天年。 */
/** hist：照史实者，善终之年与史书相同 */
export function lifespan(p, R, hist) {
  const age = p.y[1] - p.y[0] - (p.y[0] < 0 && p.y[1] > 0 ? 1 : 0); if (['病', '老', '不详'].includes(p.end) || !p.end) return hist ? age : Math.max(18, Math.round(age + R.gauss(0, 4)));
  return Math.round(Math.max(age + R.range(0, 6), R.gauss(62, 9)));
}
const SUR = '赵钱孙李周吴郑王冯陈卫蒋沈韩杨朱秦许何吕张孔曹严金魏陶姜谢邹苏潘范彭鲁马苗方任袁柳史唐费薛雷贺汤罗郝安常于傅卞康伍余元孟黄穆萧尹姚邵汪毛米戴宋庞熊纪舒屈项董梁杜阮蓝闵席季麻贾路江童颜郭梅盛林钟徐邱骆高夏蔡田樊胡凌霍虞万柯卢莫房裴陆荣翁荀甄曲封储靳段焦谷车侯蓬全班仰仲伊宫宁仇甘武符刘景詹龙叶幸司韶郜薄印宿白怀蒲从鄂索咸籍赖卓蔺屠蒙池乔胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍'.split('');
const GIV = '朗毅恪昭弘彦景仲伯季子文武德元孝思敬安平远达通明哲睿勇忠信义仁礼智谦让恭俭良温克成功业承嗣绍继先世延寿康宁泰和清正直方圆'.split('');
export const madeName = (R, reg) => ['中国', '朝鲜半岛', '越南'].includes(reg) || !reg ? R.pick(SUR) + R.pick(GIV) + (R.chance(.45) ? R.pick(GIV) : '') : null;
/** 库外子嗣或无名之将：由给定才具生成 */
export function made(R, q, o = {}) {
  const v = (m, s) => Math.round(clamp(R.gauss(m, s), 5, 92));
  return { id: 'x' + Math.floor(R.f() * 1e9).toString(36), n: o.n || '某', y: [o.born ?? 0, (o.born ?? 0) + Math.round(clamp(R.gauss(56, 11), 24, 82))], abi: [v(q * .8, 12), v(q * .92, 10), v(q, 9), v(q * 1.02, 8), v(q, 10), v(q, 10), v(q * .85, 12), v(q * .3 + 38, 14)], per: [v(q * .3 + 38, 16), v(q * .5 + 26, 14), v(54, 15), v(48, 18)], tr: [], role: o.role || '君', end: '病', fake: true, reg: o.reg };
}
