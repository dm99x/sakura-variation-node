# Sakura Variation Inspired By M.M. — Node version

> A generative piece whose melody bends with the machine's "breath."
> This repository is the **Node (real-CPU) version**: the breath is driven by the computer's actual, whole-system CPU load.

**Web version (live):** <https://dm99x.net/sakura_variation/sakura_variation.html>
**Author:** Daisuke Matsuoka — [@dm99x](https://github.com/dm99x) / <https://dm99x.net>

---

## 概要 / Overview

日本古謡「さくらさくら」の冒頭を、機械の状態を「息」にして変容させる生成的小品の **Node版** です。Web版が擬似的なパラメータ（描画フレームの揺らぎなど）で息を作るのに対し、本Node版は **コンピュータの実際の、システム全体のCPU使用率** を息の主信号にしています。鳴っている最中にCPU負荷が上がると、音は明るく・速く・上へ微分音的にベンドします。

*The Node sibling of a browser piece. Where the web version's "breath" is a simulation built from browser signals, here the breath is the computer's real, whole-system CPU utilization, read live — so the machine's own condition leaks into the sound.*

## コンセプト / Concept

メレディス・モンクにおいて、フレーズの展開を駆動するのは固定された規則ではなく、身体の息でした。本作はその発想を機械へ移し、「機械にとっての息とは何か」を問います。Node版はその答えを最も率直な形——実CPU負荷——で示す版で、旋律は同じでも、機械のコンディションが音へ滲み出て、一度として同じには鳴りません。

## 鳴らし方 / How to run

### 必要なもの / Requirements
- Node.js 18+
- `speaker`（ネイティブビルドが必要 / requires a native build）
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
  - **Linux:** `build-essential`, `libasound2-dev` (ALSA)
  - **Windows:** build tools (e.g. `npm i -g windows-build-tools`)

### 実行 / Run
```bash
npm install
npm start          # = node sakura_variation_node.js
```

### 聴きどころ / Listening
別ターミナルでCPUに負荷をかけてみてください。/ In another terminal, put the CPU to work:
```bash
yes > /dev/null &   # occupy one core; stop later with: kill %1
```
負荷が上がると、コンソールのメーターが「吸う」側へ振れ、テンポと明るさが増し、音程がじわっと上ずります。ビルドや動画書き出しなど、ふだんの作業負荷でも構いません。

## 実装 / Implementation

息（`breath`, −1〜+1）は二つの和です。`os.cpus()` の差分から得る **システム全体の瞬時CPU使用率**（主信号）と、約9秒周期の遅いLFO（アイドル時も音を生かすため）。この息が同時に四つを駆動します。

- タイミングの微細なルバート / micro-rubato
- 音量 / loudness
- ローパスの開閉 / low-pass cutoff
- 音型を陰音階の隣へずらす小さな確率 / occasional neighbour-note nudge（基本形は保持）

さらに、`breath` を ±28セント＋独立した ±7セントの揺らぎとして全音に与える、連続的な微分音ベンドが走ります。息が凪ぐと小さな確率で音を差し控え、「間（ma）」が生まれます。

## 音の設計 / Sound

加算合成。基音＋奇数次の整数倍音（3次・5次）による、柔らかく少し虚ろなトーンです。**Web版にある下方倍音（f/2・f/3・f/4）は、Node版には入れていません** — Node版はメカニズムを率直に確かめるための純トーンの版という位置づけです。

## ファイル構成 / Structure
```
sakura_variation_node.js   # 本体（合成・スケジューラ・CPU読み取り）
package.json
README.md
LICENSE
```

## ライセンス / License
- **コード / Code:** GNU General Public License v3.0 or later — see [`LICENSE`](LICENSE).
- **旋律 / Melody:** 「さくらさくら」は日本古謡＝パブリックドメイン。 / *Sakura Sakura* is a Japanese traditional melody in the public domain.
- **作品 / Work:** メレディス・モンクへのオマージュであり、彼女の作品から素材を借用してはいません。 / An homage to Meredith Monk; no material is borrowed from her work.

## クレジット / Credits
- Concept & implementation: **Daisuke Matsuoka**（松岡大輔）
- Co-pilot in creation & implementation: **Claude (Anthropic)**

## 関連 / Related
- Web version: <https://dm99x.net/sakura_variation/sakura_variation.html>
- Author's site: <https://dm99x.net>
- 生成音楽に関する論考 / essay on generative music: <https://dm99x.net/wp-content/themes/dm99x/assets/generative_music_20251227.pdf>
