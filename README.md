<h1 align="center">重绘历史 ReHistory</h1>

https://github.com/user-attachments/assets/33cf2386-aed0-43e2-bfb4-dfaba6bfb2ae

<p align="center">
  三千年历史，都在一张世界地图上。看它当年怎样发生，也让它换一种结局。
</p>

<p align="center">
  <a href="https://lsgame.fun/rehistory/"><b>在线玩</b></a> ·
  <a href="https://github.com/siyucongcong/rehistory/raw/main/docs/demo-4k.mp4">下载 4K 演示视频</a> ·
  <a href="#english">English</a>
</p>

## 可以做什么

- **回顾历史**：拖动时间轴，从公元前 1250 年看到 2026 年，看各国疆域逐年怎样变化。1979 个重要节点可以直接跳转，也可以让历史自动重演。
- **沙盘推演**：换掉当年的君主，或者自己摆一局。秦始皇对成吉思汗，恺撒对拿破仑，战争、改革、结盟和继位会逐月推演下去。
- **胜率预测**：把同一个布局推演 300 遍，看每一方赢了多少次。布局和随机数相同，结局就一定相同，还能复制存档码发给别人。
- **档案馆**：18433 位历史人物的生平和能力评分，附后世评价和出处；另有变法改革、王朝兴衰，以及 272 位小说和传说里的虚构人物。
- **中英双语**：页面右上角切换。

能力评分是根据史书评价作出的判断，不是测量结果。疆界按当时的实际控制情况大致绘制，不代表对任何主权争端的立场。发现史实错误，欢迎提 [issue](https://github.com/siyucongcong/rehistory/issues)。

## 在本地运行

这是纯静态网站，没有依赖，也不用构建。因为用了 JavaScript 模块，不能直接双击 `index.html`，要起一个本地服务器：

```bash
git clone https://github.com/siyucongcong/rehistory.git
cd rehistory
python -m http.server 8000
```

然后用浏览器打开 <http://localhost:8000>。仓库里有大量头像图片，下载约 270 MB。

## 目录

| 目录 | 内容 |
| --- | --- |
| `js/` | 地图、推演、时间轴和各个页面 |
| `im/` | 沉浸式对话、动效和人物头像 |
| `data/` | 疆域、人物、大事、改革和王朝数据 |
| `i18n/` | 英文翻译 |
| `css/` `img/` `film/` | 样式、图片和首页视频 |

## 协议

本项目以 [MIT 协议](LICENSE) 开源。字体、引文和小说人物等第三方内容仍归各自的权利人，按原来的协议使用，见 [THIRD_PARTY.md](THIRD_PARTY.md)。

---

<a id="english"></a>

## English

**ReHistory** puts three thousand years of history on one world map. Watch how it happened, then give it a different ending.

- **Look back**: drag the timeline from 1250 BC to 2026 and watch borders change year by year, with 1,979 key moments to jump to.
- **Simulate**: replace the rulers of any year, or set up your own match. Wars, reforms, alliances and successions play out month by month.
- **Win rates**: run the same setup 300 times and see how often each side wins.
- **Archive**: 18,433 historical figures with biographies, ratings and cited sources, plus reforms, dynasties and 272 fictional characters.
- **Chinese and English**: switch at the top right of the page.

[Play online](https://lsgame.fun/rehistory/), or run it locally with `python -m http.server 8000` and open <http://localhost:8000>. There is nothing to install or build.

Ratings are judgements based on historical sources, not measurements. Borders are approximate, follow actual control at the time, and take no position on any sovereignty dispute.

Released under the [MIT License](LICENSE). Third-party material keeps its own terms; see [THIRD_PARTY.md](THIRD_PARTY.md).
