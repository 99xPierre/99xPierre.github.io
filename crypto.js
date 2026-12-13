/* ============================================================
 * crypto.js — 密码学与校验工具
 * 仅用于本游戏客户端的答案哈希校验（防直接查看源码得到明文）。
 * ============================================================ */

/**
 * SHA-256（同步，ASCII/Latin-1 输入）。
 * 返回 64 位十六进制字符串。
 */
function sha256(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  var mathPow = Math.pow;
  var maxWord = mathPow(2, 32);
  var lengthProperty = 'length';
  var i, j;
  var result = '';
  var words = [];
  var asciiBitLength = ascii[lengthProperty] * 8;

  var hash = sha256.h = sha256.h || [];
  var k = sha256.k = sha256.k || [];
  var primeCounter = k[lengthProperty];

  var isComposite = {};
  for (var candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
  for (i = 0; i < ascii[lengthProperty]; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
  words[words[lengthProperty]] = (asciiBitLength);

  for (j = 0; j < words[lengthProperty];) {
    var w = words.slice(j, j += 16);
    var oldHash = hash;
    hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var i2 = i + j;
      var w15 = w[i - 15], w2 = w[i - 2];
      var a = hash[0], e = hash[4];
      var temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ ((~e) & hash[6]))
        + k[i]
        + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0
        );
      var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      var b = (hash[i] >> (j * 8)) & 255;
      result += ((b < 16) ? 0 : '') + b.toString(16);
    }
  }
  return result;
}

/**
 * 校验答案；默认忽略大小写并去除首尾空白。
 * @param {string} raw 玩家输入
 * @param {string} expectedHash 预存 SHA-256 哈希
 * @param {object} opts { upper:true, stripSpaces:false }
 */
function checkAnswer(raw, expectedHash, opts) {
  opts = opts || {};
  var s = String(raw == null ? '' : raw).trim();
  s = s.replace(/\s+/g, ' ');
  if (opts.stripSpaces) s = s.replace(/\s/g, '');
  if (opts.upper !== false) s = s.toUpperCase();
  return sha256(s) === expectedHash;
}

/* ---------- 通用小工具 ---------- */

function $(sel) { return document.querySelector(sel); }

/** 绑定“提交-校验”流程，成功时跳转到 next（可选）。 */
function bindPuzzle(inputSel, btnSel, msgSel, expectedHash, nextUrl, opts) {
  var input = $(inputSel);
  var btn = $(btnSel);
  var msg = $(msgSel);
  if (!input || !btn) return;

  function submit() {
    var v = input.value;
    if (!v.trim()) {
      msg.className = 'msg err';
      msg.textContent = '// empty input';
      return;
    }
    if (checkAnswer(v, expectedHash, opts)) {
      msg.className = 'msg ok';
      msg.textContent = '// SIGNAL ACCEPTED';
      btn.disabled = true;
      if (nextUrl) {
        fadeTo(nextUrl);
      }
    } else {
      msg.className = 'msg err';
      msg.textContent = '// SIGNAL REJECTED — the archive does not open';
      input.select();
    }
  }

  btn.addEventListener('click', submit);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submit();
  });
}

/** 展开/收起提示框。 */
/** 页面统一渐隐后跳转。 */
function fadeTo(url) {
  document.body.style.transition = 'opacity .45s ease';
  document.body.style.opacity = '0';
  setTimeout(function () { location.href = url; }, 430);
}

function bindHint(btnSel, boxSel) {
  var btn = $(btnSel);
  var box = $(boxSel);
  if (!btn || !box) return;
  btn.addEventListener('click', function () {
    var open = box.style.display === 'block';
    box.style.display = open ? 'none' : 'block';
    btn.textContent = open ? 'SHOW HINT' : 'HIDE HINT';
  });
}

/* ---------- 常用密码工具（供谜题内嵌/辅助） ---------- */

function caesar(str, shift) {
  return str.replace(/[a-zA-Z]/g, function (c) {
    var base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode((c.charCodeAt(0) - base + shift + 26) % 26 + base);
  });
}

function atbash(str) {
  return str.replace(/[a-zA-Z]/g, function (c) {
    var base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + (25 - (c.charCodeAt(0) - base)));
  });
}

function rot13(str) { return caesar(str, 13); }

/* ---------- 谜题页：随机 hint / 点击复制 ---------- */

/** 从 data-hints（用 | 分隔）里随机取一句显示。 */
function showRandomHint(sel) {
  var el = $(sel);
  if (!el) return;
  var list = (el.getAttribute('data-hints') || '').split('|').filter(Boolean);
  if (!list.length) return;
  el.textContent = list[Math.floor(Math.random() * list.length)];
}

/** 点击元素复制其文本，保留不可见字符。 */
function bindCopy(sel) {
  var el = $(sel);
  if (!el) return;
  el.addEventListener('click', function () {
    var text = el.textContent;
    var done = function () {
      el.classList.add('copied');
      setTimeout(function () { el.classList.remove('copied'); }, 1000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  });
}

function fallbackCopy(text, done) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  done();
}

/* ---------- 所有页面的 return 统一渐隐 ---------- */

(function () {
  var links = document.querySelectorAll('a.back');
  for (var i = 0; i < links.length; i++) {
    (function (link) {
      var href = link.getAttribute('href');
      if (!href || href === '#') return;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        fadeTo(href);
      });
    })(links[i]);
  }
})();
