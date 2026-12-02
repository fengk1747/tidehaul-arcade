// main.ts — 潮汐货栈 · TIDEHAUL 的提交入口（Node 22，标准库 only）。
// 把仓库里的 game/ 与 screenshots/ 复制到输出目录，
// 再用 kit 的 buildDossier 写出 dossier.json。
// 两次运行输出完全相同的字节：不写时间戳、不写随机数。
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameSrc = join(repoRoot, 'game');
const shotsSrc = join(repoRoot, 'screenshots');

if (!existsSync(gameSrc)) {
  throw new Error('missing game/ directory next to main.ts: ' + gameSrc);
}
if (!existsSync(shotsSrc)) {
  throw new Error('missing screenshots/ directory next to main.ts: ' + shotsSrc);
}

// 输出目录本身是挂载点、删不掉（评分沙箱里它归 root 所有）：
// 只清掉里面的条目，不动目录本身；目录不存在时才新建。
// 评分沙箱的输出目录一开始就是空的，所以这里只是求两次运行结果一致。
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

// 原样复制游戏与截图（不改内容、不改顺序）。
cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });

// 由 kit 的 dossier 库生成提交清单。
const dossierText = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outDir, 'dossier.json'), dossierText, 'utf8');
console.log('dossier written: ' + join(outDir, 'dossier.json'));
