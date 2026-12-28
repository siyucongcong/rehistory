// 搜人所用的俗称与异译：每行一人，先写人物号，后列别称。姓加名、姓加字者由程序自动拼出，不在此列。
const T = `
di_xin 商纣 殷纣王
jiang_ziya 姜太公 姜尚 吕望
fuchai 吴王夫差
goujian 勾践
bai_qi 武安君
xiang_yu 西楚霸王 楚霸王 项籍
liu_bei 刘皇叔 昭烈帝
zhuge_liang 卧龙 诸葛武侯
pang_tong 凤雏
guan_yu 关公 关帝 关二爷
cao_cao 曹阿瞒 魏武
wei_zheng 魏征
li_ji 徐茂公 徐懋功
wu_zetian 武媚娘 武后 则天皇帝
li_longji 李三郎
wanyan_zongbi 金兀术 完颜兀术
yue_fei 岳武穆 岳鹏举
zhu_yuanzhang 朱重八
zhu_di 永乐大帝
liu_ji 刘青田
genghis_khan 元太祖
kublai 薛禅可汗
nurhaci 清太祖
hong_taiji 清太宗
xuanye 康熙大帝 清圣祖
yinzhen 清世宗
hongli 清高宗
zhang_fei 张翼德
cixi 西太后 叶赫那拉
sun_yatsen 孙逸仙 孙中山先生
chiang_kaishek 蒋公 常凯申
yuan_shikai 袁项城 洪宪皇帝
zhang_xueliang 少帅
zhang_zuolin 张大帅 东北王
yaqub_beg 穆罕默德·雅霍甫
bayanchur 回鹘 回纥 磨延啜
jebe 者别
gar_tongtsen 噶尔东赞
lun_qinling 噶尔钦陵
esen 额森
altan_khan 阿勒坦汗
shotoku_taishi 厩户皇子
hojo_soun 伊势宗瑞 伊势新九郎
uesugi_kenshin 长尾景虎 军神
takeda_shingen 武田晴信
oda_nobunaga 第六天魔王
toyotomi_hideyoshi 羽柴秀吉 木下秀吉
kuroda_kanbei 黑田孝高 黑田如水
takenaka_hanbei 竹中重治
tokugawa_ieyasu 松平元康
sanada_yukimura 真田信繁
kennyo 本愿寺显如
kido_takayoshi 桂小五郎
himiko 邪马台
gwanggaeto 好太王 谈德
yeon_gaesomun 泉盖苏文
kim_chunchu 新罗武烈王
wang_geon 高丽太祖
yi_seonggye 朝鲜太祖
sejong 朝鲜世宗
dae_joyeong 渤海高王
trung_trac 征氏姐妹 二征夫人
tran_hung_dao 陈国峻
nguyen_hue 光中皇帝
nguyen_anh 阮世祖 阮朝嘉隆帝
le_loi 黎太祖
ly_cong_uan 李太祖
jayavarman_ii 阇耶跋摩
suryavarman_ii 苏耶跋摩二世 吴哥窟
anawrahta 阿努律陀
bayinnaung 勃印曩
naresuan 纳瑞宣 纳黎宣
taksin 郑昭 达信大帝
rama_i 却克里 昭披耶却克里
chulalongkorn 拉玛五世
gajah_mada 加查马达 卡查玛达
parameswara 拜里迷苏剌
porus 波罗斯
chandragupta_maurya 旃陀罗笈多·孔雀 孔雀王
ashoka 阿输迦 无忧王 阿育王
chanakya 侨底利耶
menander 米南德
samudragupta 三摩陀罗笈多 海护王
chandragupta_ii 旃陀罗笈多二世
harsha 曷利沙 羯若鞠阇
rajaraja_i 朱罗 罗阇罗阇·朱罗
rajendra_i 朱罗 拉真陀罗
prithviraj 普利色毗罗阇
iltutmish 伊杜米思
alauddin_khalji 阿拉丁·卡尔吉 阿拉乌丁·哈勒吉
muhammad_tughluq 图格卢克
akbar 阿克巴大帝
shah_jahan 沙·贾汗 泰姬陵
aurangzeb 奥朗泽布 阿拉姆吉尔
shivaji 西瓦吉
haidar_ali 海达尔·阿里
tipu_sultan 蒂普苏丹 铁普苏丹
ranjit_singh 兰季特·辛格
lakshmibai 章西女王 詹西女王 拉克希米·拜
gandhi 圣雄
cyrus 居鲁士二世 塞鲁士
cambyses_ii 刚比西斯
darius_i 大流士大帝
xerxes 泽尔士 泽克西斯
mithridates_i 密特里达梯 米特拉达梯 密特里达提
mithridates_ii 密特里达梯 米特拉达梯 密特里达提
ardashir_i 阿达希尔
shapur_i 沙布尔一世
shapur_ii 沙布尔二世
khosrow_i 霍斯劳一世 科斯洛埃斯
khosrow_ii 霍斯劳二世 科斯洛埃斯
tughril 图赫里勒
alp_arslan 阿尔普·阿斯兰
malik_shah 马立克沙
nizam_al_mulk 尼扎姆·莫尔克
muhammad_khwarazm 花剌子模沙
jalal_ad_din 扎兰丁 札阑丁
timur 跛子帖木儿 瘸子帖木儿
ulugh_beg 乌鲁伯格 兀鲁伯格
ismail_i 伊斯迈尔一世
abbas_i 阿巴斯大帝 阿拔斯大帝 阿巴斯一世
nader_shah 纳迪尔·沙 纳德沙
reza_shah 礼萨·汗 巴列维
sargon_akkad 萨尔贡大帝 萨尔贡一世
sennacherib 西拿基立
croesus 克罗伊索斯
zenobia 泽诺比娅
nur_ad_din 努尔·丁
suppiluliuma_i 苏皮卢利乌马
narmer 纳尔迈
djoser 卓瑟
khufu 齐奥普斯 基奥普斯
hatshepsut 哈特舍普苏特 哈采普苏特
thutmose_iii 图特摩西斯
akhenaten 阿肯那顿 阿肯纳顿
ramesses_ii 拉美西斯大帝 拉美斯二世 拉姆西斯
muhammad_ali 穆罕默德·阿里帕夏
baybars 拜巴尔
saladin 撒拉丁
cleopatra 克娄巴特拉 埃及艳后 克丽奥佩特拉
mansa_musa 曼沙·穆萨
sundiata 孙迪亚塔 松迪亚塔·凯塔
sunni_ali 松尼·阿里
shaka 沙卡
menelik_ii 曼涅里克
haile_selassie 塞拉西一世
hamilcar 哈米尔卡
hannibal 汉尼拔·巴卡
gaiseric 该萨里克 盖塞里克
nzinga 恩辛加
abu_bakr 阿布·伯克尔 阿布·贝克尔
umar 奥马尔
khalid_ibn_walid 哈立德·伊本·瓦利德 瓦立德
amr_ibn_al_as 阿穆尔
muawiya 穆阿维亚
al_walid_i 瓦立德一世
al_mamun 麦蒙
qutayba 古太白
el_cid 埃尔·熙德
isabella_i 伊莎贝尔一世
ferdinand_ii 斐迪南二世 斐迪南
cortes 科尔特兹 科特斯
philip_ii_spain 菲利普二世 腓力二世
philip_iv_spain 菲利普四世 腓力四世
charles_ii_spain 查理二世
charles_iii_spain 查理三世
henry_navigator 亨利王子 航海家亨利
pombal 蓬巴尔
albuquerque 阿尔布开克
osman_i 奥斯曼大帝
mehmed_ii 征服者穆罕默德 默罕默德二世
bayezid_i 巴耶塞特一世 雷霆
suleiman 苏莱曼大帝 苏里曼 苏莱曼大帝一世
barbarossa 巴巴罗萨
koprulu_mehmed 柯普律吕
abdul_hamid_ii 阿卜杜勒·哈米德二世
ataturk 阿塔图尔克 基马尔 土耳其之父
lysander 吕山德 来山得
pericles 伯利克里
alcibiades 阿尔西比亚德斯
epaminondas 伊帕密浓达
themistocles 特米斯托克利
cleisthenes 克利斯提尼
leonidas 李奥尼达 斯巴达三百勇士
philip_ii 菲利普二世 马其顿的腓力
alexander_the_great 亚历山大三世 亚力山大
antigonus_i 独眼安提柯
cassander 卡桑德
pyrrhus 皮鲁士 皮拉斯
antiochus_iii 安条克大帝
mithridates_vi 米特拉达梯 密特里达梯 密特里达提
romulus 罗慕洛
scipio_africanus 西庇阿·阿非利加努斯
marius 马里乌斯
spartacus 斯巴达克思
julius_caesar 凯撒 凯撒大帝 尤利乌斯·凯撒 恺撒大帝 盖乌斯·尤利乌斯·凯撒
mark_antony 马克·安东尼
augustus 盖乌斯·屋大维
tiberius 提贝里乌斯 提庇留
caligula 卡里古拉
claudius 克劳狄乌斯 克劳迪乌斯
nero 尼录
vespasian 韦帕芗 维斯帕先 韦斯帕芗
titus 提多
domitian 多米提安
hadrian 哈德良长城
marcus_aurelius 马可·奥里略 马可·奥勒利乌斯 马克·奥勒留 哲学家皇帝
aurelian 奥勒利安
constantine_i 君士坦丁一世
julian 朱利安 叛教者尤利安
aetius 艾提乌斯 埃提乌斯
vercingetorix 维钦及托列克斯
pepin_short 丕平三世
charlemagne 查理曼大帝 卡尔大帝
philip_ii_france 腓力·奥古斯都 菲利普二世 腓力二世
philip_iv 美男子腓力 菲利普四世 腓力四世
joan_of_arc 圣女贞德
francis_i 弗兰西斯一世 法兰西斯一世
mazarin 马萨林
louis_xiv 太阳王
colbert 柯尔贝尔 科尔贝尔
turenne 杜伦尼
napoleon 拿破伦 拿破仑一世 拿破仑·波拿巴
lannes 兰纳
ney 内伊
berthier 贝尔蒂耶
napoleon_iii 路易·波拿巴
clemenceau 克里孟梭
foch 福熙
robespierre 罗伯斯比尔
talleyrand 塔莱朗
arminius 阿尔米尼乌斯 赫尔曼
otto_i 奥托一世
frederick_barbarossa 腓特烈一世 弗里德里希一世
frederick_ii_hre 弗里德里希二世
charles_iv_hre 卡尔四世
charles_v 查理五世 卡尔五世 卡洛斯一世
wallenstein 瓦伦斯坦
eugene_of_savoy 萨伏伊的欧根
frederick_the_great 腓特烈二世 弗里德里希大帝 弗里德里希二世
maria_theresa 玛丽娅·特蕾莎 特蕾西亚 玛丽亚·特蕾西亚 特雷西亚
blucher 布留赫尔 布吕歇
bismarck 铁血宰相
moltke 毛奇
wilhelm_i 德皇
wilhelm_ii 德皇
hitler 阿道夫·希特勒
rommel 沙漠之狐
boudica 博阿迪西亚
william_i 威廉一世
richard_i 理查一世 狮心理查 狮心王
john_england 失地王约翰 无地王约翰
edward_i 长腿爱德华
elizabeth_i 伊丽莎白女王
thomas_cromwell 克伦威尔
oliver_cromwell 克伦威尔 护国公
marlborough 马尔伯勒 约翰·丘吉尔 马尔巴勒
wellington 威灵顿公爵 韦尔斯利
churchill 温斯顿·丘吉尔 邱吉尔
matthias_corvinus 马蒂亚斯 马加什
hunyadi 匈雅提 胡尼奥迪
skanderbeg 斯坎德贝格
vlad_iii 德古拉 采佩什 穿刺公 弗拉德·采佩什
jogaila 雅盖洛
kosciuszko 柯斯丘什科
stephen_i_hungary 圣伊什特万
cesare_borgia 凯撒·波吉亚
machiavelli 马基雅维里
garibaldi 加里波底
victor_emmanuel_ii 维克多·伊曼纽尔二世
justinian_i 查士丁尼大帝
narses 纳尔塞斯
heraclius 赫拉克利乌斯
alexios_i 阿历克塞一世
basil_ii 保加利亚人屠夫
william_the_silent 威廉·奥兰治 奥兰治的威廉 奥兰治亲王
maurice_of_nassau 拿骚的莫里斯
harald_hardrada 哈拉尔·哈德拉达
gustavus_adolphus 古斯塔夫二世 北方雄狮
charles_xii 查理十二世
vladimir_i 弗拉基米尔大帝
alexander_nevsky 亚历山大·涅夫斯基
dmitry_donskoy 德米特里·顿斯科伊
ivan_iii 伊凡大帝
ivan_iv 伊凡四世 恐怖伊凡 伊万雷帝
peter_i 彼得一世
catherine_ii 凯瑟琳大帝 叶卡捷琳娜大帝
trotsky 托洛斯基
pachacuti 帕查库蒂
moctezuma_ii 蒙特苏马
cuauhtemoc 库奥特莫克 瓜特莫克
toussaint 杜桑
bolivar 西蒙·玻利瓦尔
juarez 华雷斯
washington 乔治·华盛顿
lincoln 亚伯拉罕·林肯
theodore_roosevelt 老罗斯福 泰迪·罗斯福
franklin_roosevelt 小罗斯福
stonewall_jackson 托马斯·杰克逊
kamehameha 卡米哈米哈
wei_rui 韦睿 韦虎
yixin 恭亲王 奕訢 恭亲王奕訢`;

export const ALT = new Map(T.trim().split('\n').map(l => { const [id, ...a] = l.trim().split(' '); return [id, a]; }));
const DOUBLE = ['诸葛', '司马', '夏侯', '尉迟', '慕容', '宇文', '拓跋', '长孙', '独孤', '公孙', '上官', '欧阳', '皇甫', '令狐', '完颜', '耶律', '百里', '东方', '哥舒', '仆固', '贺兰', '斛律', '赫连', '沮渠', '乞伏', '秃发'];
/** 某人的全部别称：手列者，加上由“字某、名某、讳某”拼出的姓名 */
export function altOf(p) {
  const L = [...(ALT.get(p.id) || [])], s = DOUBLE.find(d => p.n.startsWith(d)) || p.n[0];
  if (p.reg === '中国' || p.reg === '朝鲜半岛' || p.reg === '越南') for (const a of (p.a || '').split(/[，,、（）]/)) { const m = /^(?:字|名|讳|本名|原名|小字|小名)([\u4e00-\u9fff]{1,2})$/.exec(a.trim()); if (m) L.push(s + m[1]); }
  return L;
}
