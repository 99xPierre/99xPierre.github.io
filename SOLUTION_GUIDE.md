# 解密指南（完整版）

本档记录本解密游戏所有关卡的完整解法与总密码表。内容参考 `README_DEV.md` 的逐关教程，并同步当前页面的实际状态。

---

## 游戏流程概览

主界面 `index.html` 中输入密钥 → 淡出进入对应谜题页 → 解出下一关密钥 → 回到主界面继续，直至进入结局页 `layer5.html`。在结局页点击总结复制提示，再回到主界面提交，可进入彩蛋页 `egg.html`。

每个谜题页的密文/长句均可**点击复制**，剪贴板会保留不可见字符；结局页点击总结复制的是彩蛋提示；左下角 `return` 返回主界面；主界面回车提交，错误会触发红边闪烁。

---

## 总密码表

| 顺序 | 密钥 | 进入页面 | 谜题类型 |
|------|------|----------|----------|
| 入口 | `R@D10#7_K2` | `layer1.html` | 频域隐写（PNG Comment / 2D FFT） |
| 第 1 关 | `THE@ECHO_REMEMBERS#WHAT&THE_LIGHT_FORGETS` | `layer2.html` | NATO + 莫斯码 + 凯撒 |
| 第 2 关 | `COGITO~ERGO~SUM?` | `layer3.html` | 虚无主义双密钥 (Nihilist) |
| 第 3 关 | `N0_5IGNAL&` | `layer4.html` | 零宽长句 |
| 第 4 关 | `VOID@REMEMBERS#WHAT&THE_STARS_FORGOT` | `layer5.html` | 6×7 表格 + 3 栏栅栏 |
| 彩蛋 | `GO BACK BEFORE THE LIGHT. THE DEEP IS STILL LISTENING.` | `egg.html` | 结局页复制提示 |

---

## 逐关教程

### 入口：主界面 `index.html`（频域里的名字）

主界面背景使用 `assets/planet-scene.png`（1600×900），中央是无边框输入行，提示 `enter key`。入口密钥藏在背景图的频域与 PNG 元数据中。

**方法 A：PNG 元数据（最快）**

```bash
python -c "from PIL import Image; print(Image.open('assets/planet-scene.png').info.get('Comment'))"
```

输出：

```
R@D10#7_K2
```

**方法 B：2D FFT**

```python
from PIL import Image
import numpy as np

g = np.array(Image.open("assets/planet-scene.png").convert("L"), dtype=float)
F = np.fft.fftshift(np.fft.fft2(g))
m = np.log1p(np.abs(F))
m = (m - m.min()) / (np.ptp(m) + 1e-9) * 255

h, w = m.shape
crop = m[int(h * 0.02):int(h * 0.26), int(w * 0.30):int(w * 0.70)]
Image.fromarray(crop.astype(np.uint8)).resize((crop.shape[1] * 2, crop.shape[0] * 2), Image.NEAREST).save("spectrum_crop.png")
```

文字位于频谱的**顶部中央**，底部还有一份 180° 镜像；中心亮区是原图的低频分量。

**为什么直接看 FFT 看不到字**

文字以乘性方式嵌入（文字区域幅度 ×11），而原图的直流/低频分量比它大几个数量级。直接 `abs(F)` 线性显示时整张图几乎全黑，只剩中心一个亮点；必须先 `log1p` 压缩动态范围。另外不做 `fftshift` 时文字会跑到四角，容易被裁掉。

**看不到文字时依次检查**：

- 使用的是原始 `assets/planet-scene.png`，不是网页截图或聊天软件转发图；
- 处理顺序为灰度 → `fftshift` → `abs` → `log1p` → 归一化，缺少 `log` 时基本全黑；
- 裁剪并放大了顶部中央区域；整图缩到 800px 宽时文字很淡，约 30px 高，容易糊掉；
- 图片没有被二次压缩成 JPEG；高频文字会最先消失，`Comment` 元数据也会丢。

输入密钥：

```
R@D10#7_K2
```

回车提交，正确后页面淡出并进入 `layer1.html`。

---

### 第 1 关：`layer1.html`（NATO 字母表 + 莫斯码 + 凯撒）

页面标题：`NATO Phonetic — Alpha Bravo Charlie`

页面展示两行：

**第一行**：`The alphabet is moving...`  
句子中间隐藏着**零宽字符**，由网页名联想到北约字母，规则如下：

| 零宽字符 | 摩斯符号 |
|----------|----------|
| `U+200B`(B) | 点 (·) |
| `U+200C`(C)| 划 (—) |
| `U+200D`(D) | 空格 |

点击第一行复制，按上述规则解码，得到：

```
SHIFT ELEVEN BACK
```

这告诉你接下来要做**凯撒移位 11 位**。

**第二行**：密文

```
ESP@PNSZ_CPXPXMPCD#HSLE&ESP_WTRSE_QZCRPED
```

对其中的字母做凯撒解密，每个字母**向后移 11 位**（即 `-11`）；`@`、`_`、`#`、`&` 等符号不参与移位。

验证方向：`E→T`、`S→H`、`P→E`，开头即为 `THE`，确认无误。

完整解密结果：

```
THE@ECHO_REMEMBERS#WHAT&THE_LIGHT_FORGETS
```

回到主界面输入该密钥，进入 `layer2.html`。

---

### 第 2 关：`layer2.html`（虚无主义双密钥 / Nihilist）

页面密文：

```
@R@H_01SLGL44TG?
```

#### 替换表（源码注释）

符号与数字只是字母的伪装：

```
# = D    @ = K    _ = N    & = P
0 = Q    1 = U    2 = V    3 = X    4 = Y    5 = Z
~ = W
```

#### 5×5 Polybius 方阵（I/J 合并）

```
P E A K S
B C D F G
H I L M N
O Q R T U
V W X Y Z
```

#### 两个密钥坐标（行 列，1-5）

- 向前移动的密钥：`24 15` → `F` `S` → **FS**
- 向后移动的密钥：`11 12 13 14 15` → `P` `E` `A` `K` `S` → **PEAKS**

#### 解密流程

1. 把页面密文按替换表还原成纯字母：

   ```
   KRKHNQUSLGLYYTG
   ```

2. 用 **FS** 做 Nihilist 加密：每个字母换成方阵坐标，循环加上 `FS` 的坐标，逐位模 5，得到密文坐标：

   ```
   22 42 22 35 43 41 53 14 41 24 41 53 12 43 33
   ```

3. 用 **PEAKS** 做解密：循环减去 `PEAKS` 的坐标，逐位模 5：

   ```
   COGITOWERGOWSUM
   ```

4. 把 `W` 写回 `~`，并保留句末的问号：

   ```
   COGITO~ERGO~SUM?
   ```

解出密钥：

```
COGITO~ERGO~SUM?
```

回到主界面输入该密钥，进入 `layer3.html`。

---

### 第 3 关：`layer3.html`（零宽长句）

页面展示一段英文长句，句中夹杂着不可见的零宽字符：

```
the archive remembers every signal that the light forgets, and the silence between them is never empty
```

**操作**：点击整句复制，剪贴板会保留 `U+200B` / `U+200C` 等零宽字符。

**解码规则**：

- `U+200B` = 二进制 `0`
- `U+200C` = 二进制 `1`
- 每 8 位一个字符，高位在前（MSB first）
- 共 80 位，解出 10 个字符

也可直接从页面源码中提取 `&#8203;`（U+200B）与 `&#8204;`（U+200C）进行解码。

解出密钥：

```
N0_5IGNAL&
```

回到主界面输入该密钥，进入 `layer4.html`。

---

### 第 4 关：`layer4.html`（6×7 字符表格 + 3 栏栅栏）

页面初始展示一句可点击的英文：

```
What the light forgets, the void remembers.
```
点击后发现复制的不是原文，而是： `VRM_OO_` `@DMRGF#` `EOETTAV` `RRS_IEO` `HSWHETI` `TSA&B#D` `VVV and VVV?` `VO-OT`中随机一个

页面底部 `some lines are missing` 带有极淡亮光，点击它进入 6×7 字符表格界面（仅做辅助用，也可自行绘制表格）。

**表格各行**（按 01–06，第 7 列为校验字符）：

```
VRM_OO_
@DMRGF#
EOETTAV
RRS_IEO
HSWHETI
TSA&B#D
```

第 7 列自上而下为 `_`、`#`、`V`、`O`、`I`、`D`，可用来判断六行的顺序。

- `VVV and VVV?`：提示按 VVV 蛇形读取前6列，并对结果做3栏栅栏解密
- `VO-OT`：提示最终密码以 `VO` 开头、以 `OT` 结尾

**解法**：

1. 最右列校验，不参与读取。
2. 从左上角开始，按列上下折返（VVV 蛇形）读完前 6 列，得到：

   ```
   V@ERHTSSRODRMMESWA&H_TR_OGTIEB#TEAFO
   ```

3. 对此串做 **3 栏栅栏解密**：

   ```python
   def rail_dec(c, rails):
       n = len(c)
       pat, i, d = [], 0, 1
       for _ in range(n):
           pat.append(i)
           if i == 0:
               d = 1
           elif i == rails - 1:
               d = -1
           i += d
       counts = [pat.count(k) for k in range(rails)]
       rows, p = [], 0
       for k in counts:
           rows.append(list(c[p:p + k]))
           p += k
       pos = [0] * rails
       out = []
       for r in pat:
           out.append(rows[r][pos[r]])
           pos[r] += 1
       return "".join(out)
   
   print(rail_dec("V@ERHTSSRODRMMESWA&H_TR_OGTIEB#TEAFO", 3))
   ```

解出密钥：

```
VOID@REMEMBERS#WHAT&THE_STARS_FORGOT
```

回到主界面输入该密钥，进入结局页 `layer5.html`。

---

### 结局与彩蛋：`layer5.html` → `egg.html`

进入结局页看到通关总结。点击总结复制一句提示：

```
GO BACK BEFORE THE LIGHT.
THE DEEP IS STILL LISTENING.
```

回到主界面 `index.html`，把这句话粘贴进输入框并回车，即可进入彩蛋页 `egg.html`。

---

## 源码提示片段（供参考）

- 第 1 关：NATO 字母表，点/划/空格，凯撒 -11，符号不参与；两行均可点击复制，第一行复制后保留零宽字符。
- 第 2 关：符号是字母的伪装，两个密钥藏在坐标里，先向后再向前，坐标模 5 回绕，问题保留其末尾标点。
- 第 3 关：沉默有两种状态，复制它，不可见的内容能幸存于剪贴板。
- 第 4 关：有些行缺失了，最右列是校验列，前 6 列 VVV 蛇形读取，再做 3 栏栅栏解密；随机复制可能给出 `VVV and VVV?` 与 `VO-OT` 两条提示。
