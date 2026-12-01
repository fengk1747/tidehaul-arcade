[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/fengk1747/tidehaul-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/fengk1747/tidehaul-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# 潮汐货栈 · TIDEHAUL

黄昏港口里的像素风街机游戏：开着拖船，在港区收集金色货箱，再运回左侧绿灯泊位交付。红色潮闸周期性通电、水雷四处巡游——冒险冲过通电的潮闸再把货送回去，额外加 100 分。

离线可玩：纯静态文件，零网络请求。用桌面 Chrome 打开 `game/index.html` 即可开始。

## 玩法

- **目标**：收集金色货箱，运回左侧绿灯泊位。场上始终保持 3 个货箱，取走一个后会在别处刷新（离船 180px 以外）。
- **船体**：3 格船体，耗尽后结算，本地最高分自动保存。
- **潮闸**：画面中部的红色竖闸周期性通电。通电时碰到扣 1 格船体；可以等断电再过，也可以从缺口通过。载货冲过通电的潮闸、再把货送回泊位，额外 **+100 分**。
- **水雷**：红色水雷在港区内漂移，碰到扣 1 格船体。受击后有 1.5 秒无敌闪烁。
- **波次**：每波有交付 quota（第 n 波要交 n+1 箱）。达标进入下一波：潮闸缺口缩窄、通电节奏加快、水雷 +1（上限 6 个）。

## 计分

| 交付 | 分数 |
|---|---|
| 一趟运 1 箱 | 150 |
| 一趟运 2 箱 | 420 |
| 一趟运 3 箱 | 810 |
| 载货冲过通电潮闸再交付 | 额外 +100 |

船一次最多载 3 箱：满载一趟最划算，但也最危险。

## 操作

| 按键 / 鼠标 | 作用 |
|---|---|
| 回车 | 开始 / 重新开始 |
| WASD 或方向键 | 驾驶拖船 |
| 空格 | 冲刺 |
| P 或 Esc | 暂停 / 继续 |
| M | 静音开关 |
| R | 结算页重新开始 |
| 按住左键 | 向指针位置领航 |
| 右键 | 冲刺 |
| 单击 | 开始 / 继续 |

## 文件职责

| 文件 | 职责 |
|---|---|
| `main.ts` | 提交入口：复制 `game/` 与 `screenshots/` 到输出目录，生成 `dossier.json` |
| `vendor/makefun-game.ts` | kit 原样复制的 dossier 库，不改动 |
| `game/index.html` | 页面骨架：960×580 画布，按序加载 5 个脚本 |
| `game/source/pixel-shipyard.js` | 5×7 像素字体、绘图工具、黄昏港湾背景 |
| `game/source/harbor-rules.js` | 航行、潮闸、水雷、计分与波次规则 |
| `game/source/draw-harbor.js` | 拖船、货箱、泊位、潮闸、HUD 与各页面绘制 |
| `game/source/helm-controls.js` | 键盘/指针输入、帧循环、最高分、拍照模式 |
| `game/source/harbor-audio.js` | Web Audio 合成音效（拾取、交付、受击、冲刺、过波、结算） |
| `screenshots/` | 4 张实机截图（`?shot=` 拍照模式拍出） |

## 拍照模式

打开 `game/index.html?shot=cover|dash|wave|over` 可进入确定性布景（冻结逻辑、只画一帧），用于截图：

- `cover`：封面——波次 1、分数 150、3 格船体、载 1 箱的拖船、3 个货箱、泊位绿灯
- `dash`：冲刺瞬间——拖船带尾迹冲向通电潮闸，载 2 箱
- `wave`：波次 5、分数 1890、2 格船体、4 个水雷、通电潮闸
- `over`：结算页——最终分数 1230 与本地最高分
