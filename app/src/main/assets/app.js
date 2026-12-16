/* ==================== 墨读 Reader ==================== */
(function () {
  'use strict';

  /* ---------- DOM 快捷引用 ---------- */
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 本地存储（进度 + 书签 + 设置 + 导入书） ---------- */
  var STORE_KEY = 'modu_reader_data_v1';
  function emptyStore() { return { progress: {}, bookmarks: {}, settings: {}, importedBooks: [] }; }
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var d = raw ? JSON.parse(raw) : emptyStore();
      if (!d || typeof d !== 'object') return emptyStore();
      if (!d.progress) d.progress = {};
      if (!d.bookmarks) d.bookmarks = {};
      if (!d.settings) d.settings = {};
      if (!Array.isArray(d.importedBooks)) d.importedBooks = [];
      return d;
    } catch (e) { return emptyStore(); }
  }
  function saveStore(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }
  var store = loadStore();

  /* ---------- XSS 转义 ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 示例正文素材（内置书用，保证足够长可翻页） ---------- */
  var PARAGRAPH_POOL = [
    '夜色像一层薄墨，缓缓洇开在城市的边缘。远处的灯火明明灭灭，像是某种无声的召唤，让人忍不住想要走近一些，再走近一些。',
    '他记得那是一个漫长的夏天。蝉鸣从清晨持续到黄昏，空气里漂浮着潮湿的热气，连呼吸都变得缓慢而沉重。',
    '窗外的树影在墙上摇晃，把斑驳的光点洒了满地。时间仿佛在这里停住了脚步，只剩下钟摆一下一下地敲击着寂静。',
    '那条小路他走过无数次，闭着眼睛都能数清路旁的每一棵树。可今天，一切都显得陌生起来，仿佛第一次真正看见它们。',
    '信纸已经泛黄，字迹却依然清晰。那些熟悉的笔画里藏着说不完的往事，每一笔都像是敲在心口的一记轻锤。',
    '风从很远的地方吹来，带着泥土和青草的气息。她深吸一口气，忽然觉得那些困扰许久的事情，也没有那么难以释怀了。',
    '没有人回答他。走廊尽头的光照进来，在地面上拉出一道长长的影子。他站在那里，听着自己的心跳，一下，又一下。',
    '故事总是这样开始的——一个寻常的清晨，一通意料之外的电话，或者一个再也普通不过的转身。谁也不知道命运早已埋下伏笔。',
    '雨下了整整一夜。清晨推开门，满世界的喧嚣都被洗刷得干干净净，连空气都透着一股清冽的、近乎透明的凉意。',
    '他把书翻到最后一页，久久没有合上。那些文字像是从很远的地方传来，绕过漫长的岁月，准确地落在了他此刻的心上。',
    '咖啡早已凉透，窗玻璃上凝着一层薄薄的水雾。她用手指在上面画了一个模糊的形状，又看着它一点点消散。',
    '站台上的广播响了第三遍。人群涌动，行李箱的轮子在地面上滚出连绵的声响。他握紧了手中的票，终于迈出了那一步。',
    '有些话，说出口是一秒钟的事，可要在心里酝酿，却往往需要好几年。而当它终于说出口时，一切早已物是人非。',
    '月光落在书桌上，把摊开的稿纸照得发白。笔尖悬在半空迟迟没有落下——原来最难的，从来都不是提笔，而是落笔。',
    '多年以后，当他再次想起这个夜晚，依然能清晰地记得每一个细节：灯光的颜色，风的温度，还有那句没说完的话。',
    '院子里的石榴花开了又落，落了又开。日子就这么不紧不慢地过着，像一条安静的河，悄无声息地流向远方。',
    '她终于明白，所谓成长，不过是学会在一个人的夜里，安静地把眼泪擦干，然后第二天照常走出门去，迎着光。',
    '地图上的那条线弯弯曲曲，穿过山川与河流。他用铅笔在上面轻轻划过，想象着那个遥远的地方，此刻是什么模样。',
    '老唱片转到最后一圈，发出细微的沙沙声。他伸手抬起唱针，屋子里顿时安静下来，安静得能听见窗外的落叶。',
    '也许答案并不重要。重要的是，在这个辽阔而荒凉的世界里，他们曾经那样认真地寻找过，那样热烈地活过。'
  ];
  function buildIntroChapters(title, seed) {
    var names = ['第一章 缘起', '第二章 深处的回声', '第三章 无声的告别'];
    var chapters = [];
    for (var c = 0; c < 3; c++) {
      var paras = [title + ' · ' + names[c].replace(/^第.章 /, '')];
      for (var i = 0; i < 12; i++) {
        paras.push(PARAGRAPH_POOL[(seed * 3 + c * 5 + i * 7) % PARAGRAPH_POOL.length]);
      }
      chapters.push({ title: names[c], text: paras });
    }
    return chapters;
  }

  /* ---------- 书籍：内置 + 本地导入 ---------- */
  var BUILTIN_DEFS = [
    { id: 'santi', title: '三体', author: '刘慈欣', cover: 'linear-gradient(145deg,#2b3a55,#16203a)', base: 42, seed: 1 },
    { id: 'lplm', title: '狼图腾', author: '姜戎', cover: 'linear-gradient(145deg,#6b7c5a,#3d4a30)', base: 68, seed: 2 },
    { id: 'bjt', title: '边城', author: '沈从文', cover: 'linear-gradient(145deg,#8a9ba8,#5b6d7a)', base: 100, seed: 3 },
    { id: 'hybg', title: '活着', author: '余华', cover: 'linear-gradient(145deg,#b8623c,#7d3a22)', base: 15, seed: 4 },
    { id: 'mzzh', title: '明朝那些事儿', author: '当年明月', cover: 'linear-gradient(145deg,#a8863f,#6e5620)', base: 100, seed: 5 },
    { id: 'sgyy', title: '三国演义', author: '罗贯中', cover: 'linear-gradient(145deg,#7a4b3a,#4a2c20)', base: 0, seed: 6 }
  ];
  var BUILTIN_BOOKS = BUILTIN_DEFS.map(function (d) {
    return { id: d.id, title: d.title, author: d.author, cover: d.cover, base: d.base, chapters: buildIntroChapters(d.title, d.seed) };
  });
  var BOOKS = [];
  function rebuildBooks() {
    BOOKS = (store.importedBooks || []).concat(BUILTIN_BOOKS);
  }
  rebuildBooks();

  var FONTS = {
    system: '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
    song: "'ModuSong', \"Songti SC\", \"SimSun\", \"宋体\", serif",
    hei: "'ModuHei', \"PingFang SC\", \"Microsoft YaHei\", \"Heiti SC\", sans-serif",
    kai: "'ModuKai', \"Kaiti SC\", \"KaiTi\", \"楷体\", STKaiti, serif"
  };

  var state = {
    currentBook: BOOKS[0], chapterIndex: 0, theme: 'blue',
    fontFamily: 'system', fontSize: 20, lineHeight: 1.8, fontWeight: 'normal', filter: 'all',
    tocOpen: false
  };
  var FONT_SIZE_MIN = 12, FONT_SIZE_MAX = 44;

  /* ---------- 内屏目录侧栏：展开/收起 ---------- */
  function isInnerFold() { return $('#phone').classList.contains('fold-inner'); }
  function setSideToc(open) {
    state.tocOpen = !!open;
    $('#phone').classList.toggle('toc-open', state.tocOpen);
  }
  function toggleSideToc() { setSideToc(!state.tocOpen); }

  function currentChapters() {
    return (state.currentBook && state.currentBook.chapters) ? state.currentBook.chapters : [];
  }
  function effectiveProgress(b) {
    if (store.progress[b.id]) return Math.max(0, Math.min(100, store.progress[b.id].percent || 0));
    return b.base || 0;
  }

  /* ---------- 工具 ---------- */
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function switchPage(id) {
    $$('.page').forEach(function (p) { p.classList.remove('active'); });
    var target = $('#page-' + id);
    if (target) target.classList.add('active');
    if (id === 'shelf') renderShelf();
  }
  function openOverlay(id) { $('#' + id).classList.add('show'); }
  function closeOverlay(id) { $('#' + id).classList.remove('show'); }

  /* ---------- 书架渲染 ---------- */
  function renderShelf() {
    var grid = $('#book-grid');
    var list = BOOKS.filter(function (b) {
      var p = effectiveProgress(b);
      if (state.filter === 'reading') return p > 0 && p < 100;
      if (state.filter === 'done') return p === 100;
      return true;
    });
    grid.innerHTML = '';
    list.forEach(function (b) {
      var prog = effectiveProgress(b);
      var item = document.createElement('div');
      item.className = 'book-item';
      item.innerHTML =
        '<div class="book-cover" style="background:' + b.cover + '">' +
          '<span>' + esc(b.title.charAt(0)) + '</span>' +
          (prog > 0 && prog < 100 ? '<span class="book-badge">' + prog + '%</span>' : '') +
          (prog === 100 ? '<span class="book-badge">已读完</span>' : '') +
          '<div class="book-progress-mini"><i style="width:' + prog + '%"></i></div>' +
        '</div>' +
        '<div class="book-title">' + esc(b.title) + '</div>' +
        '<div class="book-author">' + esc(b.author) + '</div>';
      item.addEventListener('click', function () { openBook(b); });
      grid.appendChild(item);
    });
    var reading = BOOKS.filter(function (b) { var p = effectiveProgress(b); return p > 0 && p < 100; }).length;
    $('#shelf-footer').textContent = '共 ' + BOOKS.length + ' 本书 · ' + reading + ' 本在读';
    refreshContinueCard();
  }

  function refreshContinueCard() {
    var lastId = null, lastTime = 0;
    for (var id in store.progress) {
      if (store.progress[id].time > lastTime && effectiveProgress({ id: id, base: 0 }) > 0) {
        lastTime = store.progress[id].time; lastId = id;
      }
    }
    var lastBook = lastId ? BOOKS.filter(function (b) { return b.id === lastId; })[0] : null;
    if (!lastBook) {
      var first = BOOKS[0];
      if (first) {
        $('#continue-title').textContent = first.title;
        $('#continue-cover').textContent = first.title.charAt(0);
        $('#continue-progress').textContent = '开始阅读 · ' + first.title;
        $('#continue-bar').style.width = effectiveProgress(first) + '%';
        $('#btn-continue').onclick = function () { openBook(first); };
        $('#continue-card').onclick = function () { openBook(first); };
      }
      return;
    }
    var p = store.progress[lastId];
    var chs = lastBook.chapters || [];
    $('#continue-title').textContent = lastBook.title;
    $('#continue-cover').textContent = lastBook.title.charAt(0);
    $('#continue-progress').textContent = '已读 ' + p.percent + '% · ' + (chs[p.chapter] ? chs[p.chapter].title : '第' + (p.chapter + 1) + '章');
    $('#continue-bar').style.width = p.percent + '%';
    $('#btn-continue').onclick = (function (bk) { return function () { openBook(bk); }; })(lastBook);
    $('#continue-card').onclick = (function (bk) { return function () { openBook(bk); }; })(lastBook);
  }

  /* ---------- 进度记忆 ---------- */
  function saveProgress() {
    if (!state.currentBook) return;
    var id = state.currentBook.id;
    var body = $('#reader-body');
    var max = Math.max(1, body.scrollHeight - body.clientHeight);
    var pct = Math.min(100, Math.round(body.scrollTop / max * 100));
    store.progress[id] = { chapter: state.chapterIndex, scroll: body.scrollTop, percent: pct, time: Date.now() };
    saveStore(store);
  }
  function getProgress(id) { return store.progress[id] || null; }

  /* ---------- 折叠屏内容锚点 ---------- */
  function getReadingAnchor() {
    var body = $('#reader-body');
    var ps = $$('#chapter-content p');
    var top = body.scrollTop;
    for (var i = 0; i < ps.length; i++) {
      if (ps[i].offsetTop + ps[i].offsetHeight > top) {
        return { chapter: state.chapterIndex, pIndex: i, ratio: (top - ps[i].offsetTop) / Math.max(1, ps[i].offsetHeight) };
      }
    }
    return { chapter: state.chapterIndex, pIndex: Math.max(0, ps.length - 1), ratio: 0 };
  }
  function restoreReadingAnchor(anchor) {
    if (!anchor) return;
    if (state.chapterIndex !== anchor.chapter) { state.chapterIndex = anchor.chapter; renderChapter(); }
    var p = $$('#chapter-content p')[anchor.pIndex];
    if (p) $('#reader-body').scrollTop = p.offsetTop + p.offsetHeight * (anchor.ratio || 0);
  }

  /* ---------- 打开书籍 / 章节渲染 ---------- */
  function openBook(book) {
    if (!book) return;
    saveProgress();
    state.currentBook = book;
    var p = getProgress(book.id);
    state.chapterIndex = p ? (p.chapter || 0) : 0;
    $('#reader-title').textContent = book.title;
    renderChapter();
    if (p && p.scroll) {
      var body = $('#reader-body');
      requestAnimationFrame(function () { requestAnimationFrame(function () { body.scrollTop = p.scroll; }); });
    }
    renderToc();
    refreshBookmarkBtn();
    switchPage('reader');
    setSideToc(false); // 打开书默认收起目录
    $('#reader-top').classList.remove('show');
    $('#reader-bottom').classList.remove('show');
  }

  function renderChapter() {
    var chs = currentChapters();
    if (!chs.length) {
      $('#chapter-title').textContent = '（暂无内容）';
      $('#chapter-content').innerHTML = '<p>这本书还没有可阅读的内容。</p>';
      $('#reader-body').scrollTop = 0;
      updateChapterProgress(0);
      return;
    }
    if (state.chapterIndex >= chs.length) state.chapterIndex = chs.length - 1;
    var ch = chs[state.chapterIndex];
    $('#chapter-title').textContent = ch.title;
    var html = '';
    (ch.text || []).forEach(function (p) { html += '<p>' + esc(p) + '</p>'; });
    $('#chapter-content').innerHTML = html;
    $('#reader-body').scrollTop = 0;
    updateChapterProgress(0);
  }

  function updateChapterProgress(v) {
    $('#chapter-progress').value = v;
    $('#chapter-progress-text').textContent = Math.round(v) + '%';
  }
  function updateChapterProgressFromScroll() {
    var body = $('#reader-body');
    var max = Math.max(1, body.scrollHeight - body.clientHeight);
    var pct = Math.min(100, Math.round(body.scrollTop / max * 100));
    $('#chapter-progress').value = pct;
    $('#chapter-progress-text').textContent = pct + '%';
  }
  function gotoChapter(i) {
    var chs = currentChapters();
    if (i < 0 || i >= chs.length) return false;
    state.chapterIndex = i;
    renderChapter();
    saveProgress();
    renderToc();
    refreshBookmarkBtn();
    setSideToc(false); // 选章后收起侧栏，专注阅读
    return true;
  }

  function renderToc() {
    var list = $('#toc-list');
    list.innerHTML = '';
    currentChapters().forEach(function (ch, i) {
      var item = document.createElement('div');
      item.className = 'toc-item' + (i === state.chapterIndex ? ' active' : '');
      item.innerHTML = '<span>' + esc(ch.title) + '</span><small>' + (i === state.chapterIndex ? '阅读中' : '') + '</small>';
      item.addEventListener('click', function () { gotoChapter(i); closeOverlay('toc-overlay'); });
      list.appendChild(item);
    });
    renderSideToc();
  }
  function renderSideToc() {
    var list = $('#side-toc-list');
    if (!list) return;
    list.innerHTML = '';
    currentChapters().forEach(function (ch, i) {
      var item = document.createElement('div');
      item.className = 'side-toc-item' + (i === state.chapterIndex ? ' active' : '');
      item.textContent = ch.title;
      item.addEventListener('click', function () { gotoChapter(i); });
      list.appendChild(item);
    });
  }

  /* ---------- 书签系统 ---------- */
  function getBookmarks(id) { return store.bookmarks[id] || []; }
  function currentExcerpt() {
    var ps = $$('#chapter-content p');
    var top = $('#reader-body').scrollTop;
    for (var i = 0; i < ps.length; i++) {
      if (ps[i].offsetTop > top - 40) return ps[i].textContent.slice(0, 60);
    }
    return ps.length ? ps[ps.length - 1].textContent.slice(0, 60) : '';
  }
  function refreshBookmarkBtn() {
    if (!state.currentBook) return;
    var marks = getBookmarks(state.currentBook.id);
    var excerpt = currentExcerpt();
    var exists = marks.some(function (m) { return m.chapter === state.chapterIndex && m.excerpt === excerpt; });
    $('#btn-bookmark').classList.toggle('active', exists);
  }
  function toggleBookmark() {
    var id = state.currentBook.id;
    var marks = getBookmarks(id);
    var excerpt = currentExcerpt();
    var idx = -1;
    for (var i = 0; i < marks.length; i++) {
      if (marks[i].chapter === state.chapterIndex && marks[i].excerpt === excerpt) { idx = i; break; }
    }
    if (idx >= 0) { marks.splice(idx, 1); toast('已删除书签'); }
    else {
      var ch = currentChapters()[state.chapterIndex] || { title: '' };
      marks.push({ chapter: state.chapterIndex, scroll: $('#reader-body').scrollTop, excerpt: excerpt, chapterTitle: ch.title, time: Date.now() });
      marks.sort(function (a, b) { return a.chapter - b.chapter || a.scroll - b.scroll; });
      toast('已添加书签');
    }
    store.bookmarks[id] = marks;
    saveStore(store);
    refreshBookmarkBtn();
  }
  function renderBookmarks() {
    var list = $('#bookmark-list');
    var marks = getBookmarks(state.currentBook.id);
    list.innerHTML = '';
    if (!marks.length) {
      list.innerHTML = '<div class="bookmark-empty">还没有书签<br>阅读时点击顶部 🔖 添加</div>';
      return;
    }
    marks.forEach(function (m, i) {
      var item = document.createElement('div');
      item.className = 'bookmark-item';
      item.innerHTML =
        '<div class="bookmark-icon"><svg viewBox="0 0 24 24"><path d="M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2z"/></svg></div>' +
        '<div class="bookmark-info"><b>' + esc(m.chapterTitle || '第' + (m.chapter + 1) + '章') + '</b>' +
        '<p>' + esc(m.excerpt || '（无摘录）') + '</p>' +
        '<small>' + new Date(m.time).toLocaleString('zh-CN') + '</small></div>' +
        '<button class="bookmark-del" data-idx="' + i + '" aria-label="删除">×</button>';
      item.addEventListener('click', function (e) {
        if (e.target.closest('.bookmark-del')) return;
        state.chapterIndex = m.chapter;
        renderChapter(); renderToc();
        var body = $('#reader-body');
        requestAnimationFrame(function () { requestAnimationFrame(function () { body.scrollTop = m.scroll || 0; }); });
        closeOverlay('bookmark-overlay');
        refreshBookmarkBtn();
      });
      list.appendChild(item);
    });
    $$('.bookmark-del').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        getBookmarks(state.currentBook.id).splice(idx, 1);
        saveStore(store); renderBookmarks(); refreshBookmarkBtn();
        toast('已删除书签');
      });
    });
  }

  /* ---------- 主题与排版 ---------- */
  function applyTheme(theme) {
    state.theme = theme; store.settings.theme = theme; saveStore(store);
    document.documentElement.setAttribute('data-theme', theme);
    $$('.theme-dot').forEach(function (d) { d.classList.toggle('active', d.getAttribute('data-theme') === theme); });
  }
  function applyFont(font) {
    state.fontFamily = font; store.settings.font = font; saveStore(store);
    document.documentElement.style.setProperty('--reader-font', FONTS[font] || FONTS.system);
    var sels = $$('.font-select');
    for (var i = 0; i < sels.length; i++) sels[i].value = font;
  }
  function applyFontSize(size) {
    state.fontSize = Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, size));
    store.settings.fontSize = state.fontSize; saveStore(store);
    document.documentElement.style.setProperty('--reader-font-size', state.fontSize + 'px');
    $('#font-size-val').textContent = state.fontSize;
    $('#m-font-size-val').textContent = state.fontSize;
  }
  function applyFontWeight(w) {
    state.fontWeight = (w === 'bold') ? 'bold' : 'normal';
    store.settings.fontWeight = state.fontWeight; saveStore(store);
    document.documentElement.style.setProperty('--reader-font-weight', state.fontWeight === 'bold' ? '700' : '400');
    $$('.weight-select').forEach(function (s) { s.value = state.fontWeight; });
  }
  function applyLineHeight(lh) {
    state.lineHeight = Math.max(1.2, Math.min(2.6, Math.round(lh * 10) / 10));
    store.settings.lineHeight = state.lineHeight; saveStore(store);
    document.documentElement.style.setProperty('--reader-line-height', state.lineHeight);
    $('#line-height-val').textContent = state.lineHeight;
    $('#m-line-height-val').textContent = state.lineHeight;
  }

  /* ==================== 文件导入与解析 ==================== */

  // 读取文本：UTF-8 优先，检测乱码则回退 GB18030
  function decodeUtf8OrGb(u8) {
    var utf8 = '';
    try { utf8 = new TextDecoder('utf-8').decode(u8); } catch (e) { utf8 = ''; }
    var bad = (utf8.match(/\uFFFD/g) || []).length;
    if (!utf8 || (bad > 2 && bad / Math.max(1, utf8.length) > 0.002)) {
      try { return new TextDecoder('gb18030').decode(u8); } catch (e) {}
    }
    return utf8;
  }

  // 按空行/换行切段；若整段没有换行，按句号粗切
  function splitParagraphs(block) {
    var lines = block.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length > 1) return lines;
    var text = lines[0] || '';
    if (text.length < 200) return text ? [text] : [];
    var parts = text.split(/(?<=[。！？!?])/).filter(Boolean);
    var out = [], buf = '';
    parts.forEach(function (p) {
      buf += p;
      if (buf.length >= 120) { out.push(buf.trim()); buf = ''; }
    });
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  // TXT → 章节数组。识别"第X章/回/节/卷/部"或"Chapter N"标题行
  function parseTxt(text) {
    var lines = text.split(/\r?\n/);
    var chapterRe = /^\s*(第[零一二三四五六七八九十百千万〇0-9]+[章节回卷部篇集](?:\s*[^\n]{0,24})?|Chapter\s+\d+[^\n]{0,40}|CHAPTER\s+\d+[^\n]{0,40})\s*$/i;
    var chapters = [], cur = null;
    lines.forEach(function (line) {
      var t = line.trim();
      if (!t) return;
      if (chapterRe.test(t)) {
        cur = { title: t, text: [] };
        chapters.push(cur);
      } else {
        if (!cur) { cur = { title: '正文', text: [] }; chapters.push(cur); }
        cur.text.push(t);
      }
    });
    // 清理空章
    chapters = chapters.filter(function (c) { return c.text.length; });
    if (!chapters.length) return [{ title: '全文', text: splitParagraphs(text) }];
    // 正文过少时按长度切章，便于翻页与目录
    if (chapters.length < 2) {
      var paras = chapters[0].text;
      if (paras.length > 40) {
        var chunks = [], chunkSize = 20;
        for (var i = 0; i < paras.length; i += chunkSize) {
          chunks.push({ title: '第' + (chunks.length + 1) + '节', text: paras.slice(i, i + chunkSize) });
        }
        return chunks;
      }
    }
    return chapters;
  }

  // HTML → 纯文本
  function htmlToText(html) {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|li|section)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); })
      .replace(/\n{2,}/g, '\n').trim();
  }

  // EPUB（ZIP）解析：读 central directory + DecompressionStream('deflate-raw')
  function parseEpub(arrayBuffer) {
    return new Promise(function (resolve, reject) {
      try {
        var u8 = new Uint8Array(arrayBuffer);
        var dv = new DataView(arrayBuffer);
        var eocd = -1;
        for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
          if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        }
        if (eocd < 0) return reject(new Error('不是有效的 EPUB 文件'));
        var count = dv.getUint16(eocd + 10, true);
        var p = dv.getUint32(eocd + 16, true);
        var entries = [];
        var td = new TextDecoder('utf-8');
        for (var n = 0; n < count; n++) {
          if (dv.getUint32(p, true) !== 0x02014b50) break;
          var method = dv.getUint16(p + 10, true);
          var compSize = dv.getUint32(p + 20, true);
          var nameLen = dv.getUint16(p + 28, true);
          var extraLen = dv.getUint16(p + 30, true);
          var commentLen = dv.getUint16(p + 32, true);
          var localOff = dv.getUint32(p + 42, true);
          var name = td.decode(u8.subarray(p + 46, p + 46 + nameLen));
          entries.push({ name: name, method: method, compSize: compSize, localOff: localOff });
          p += 46 + nameLen + extraLen + commentLen;
        }
        function readEntry(ent) {
          var lo = ent.localOff;
          var nl = dv.getUint16(lo + 26, true), el = dv.getUint16(lo + 28, true);
          var start = lo + 30 + nl + el;
          var data = u8.subarray(start, start + ent.compSize);
          if (ent.method === 0) return Promise.resolve(data);
          if (ent.method === 8) {
            if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('当前系统不支持 EPUB 解压'));
            try {
              var ds = new DecompressionStream('deflate-raw');
              var stream = new Blob([data]).stream().pipeThrough(ds);
              return new Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
            } catch (e) { return Promise.reject(e); }
          }
          return Promise.reject(new Error('不支持的压缩方式'));
        }
        var htmlEntries = entries.filter(function (e) {
          return /\.(x?html|htm)$/i.test(e.name) && !/(nav|toc|cover|title)/i.test(e.name);
        });
        htmlEntries.sort(function (a, b) { return a.name.localeCompare(b.name, 'zh', { numeric: true }); });
        if (!htmlEntries.length) return reject(new Error('EPUB 中未找到正文'));
        var chapters = [];
        var idx = 0;
        function next() {
          if (idx >= htmlEntries.length) {
            if (!chapters.length) return reject(new Error('未能提取正文内容'));
            return resolve(chapters);
          }
          var ent = htmlEntries[idx++];
          readEntry(ent).then(function (bytes) {
            var text = htmlToText(td.decode(bytes));
            if (text.length >= 10) {
              chapters.push({ title: '第' + chapters.length + '章', text: splitParagraphs(text) });
            }
            next();
          }).catch(function (e) { reject(e); });
        }
        next();
      } catch (e) { reject(e); }
    });
  }

  function makeBook(file, chapters) {
    return {
      id: 'imp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title: file.name.replace(/\.(txt|epub)$/i, '') || '未命名',
      author: '本地导入',
      cover: 'linear-gradient(145deg,#3f6fb5,#24436f)',
      chapters: chapters,
      imported: true
    };
  }

  function importFiles(files, inputEl) {
    if (!files || !files.length) return;
    var total = files.length, ok = 0;
    toast('正在导入 ' + total + ' 本书…');
    var chain = Promise.resolve();
    Array.prototype.forEach.call(files, function (file) {
      chain = chain.then(function () {
        return new Promise(function (resolve) {
          var isEpub = /\.epub$/i.test(file.name);
          var task = isEpub
            ? file.arrayBuffer().then(parseEpub)
            : file.arrayBuffer().then(function (ab) { return parseTxt(decodeUtf8OrGb(new Uint8Array(ab))); });
          task.then(function (chapters) {
            if (!chapters || !chapters.length) throw new Error('未解析出正文');
            var book = makeBook(file, chapters);
            store.importedBooks.unshift(book);
            if (!saveStore(store)) throw new Error('本机存储空间不足，无法保存这本书');
            ok++;
          }).catch(function (e) {
            toast('《' + file.name + '》导入失败：' + e.message);
          }).then(resolve);
        });
      });
    });
    chain.then(function () {
      if (inputEl) inputEl.value = '';
      if (!ok) { toast('没有成功导入的书籍'); return; }
      rebuildBooks();
      renderShelf();
      // 直接打开最后一本成功导入的书
      var last = store.importedBooks[0];
      var book = BOOKS.filter(function (b) { return b.id === last.id; })[0];
      closeOverlay('import-overlay');
      toast('已导入 ' + ok + ' 本，正在打开《' + book.title + '》');
      openBook(book);
    });
  }

  /* ---------- 翻页 ---------- */
  function turnPage(dir) {
    var body = $('#reader-body');
    var step = Math.max(120, Math.round(body.clientHeight * 0.86));
    var before = body.scrollTop;
    body.scrollTop = before + dir * step;
    // 到达章末且向后翻 → 自动进入下一章
    if (dir > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 4 && state.chapterIndex < currentChapters().length - 1) {
      gotoChapter(state.chapterIndex + 1);
    }
  }
  function toggleToolbar() {
    $('#reader-top').classList.toggle('show');
    $('#reader-bottom').classList.toggle('show');
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    $$('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.nav-item').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        switchPage(btn.getAttribute('data-page'));
      });
    });

    $$('#shelf-tabs .tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#shelf-tabs .tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        state.filter = tab.getAttribute('data-filter');
        renderShelf();
      });
    });

    // 继续阅读 / 书籍点击
    $('#btn-continue').addEventListener('click', function () { openBook(BOOKS[0]); });
    $('#continue-card').addEventListener('click', function () { openBook(BOOKS[0]); });

    // 返回
    $('#btn-back').addEventListener('click', function () {
      saveProgress();
      $$('.nav-item').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-page') === 'shelf'); });
      switchPage('shelf');
    });

    // 翻页：点击左 1/3 上一页、右 1/3 下一页、中间唤出工具栏
    $('#reader-body').addEventListener('click', function (e) {
      var sel = window.getSelection && window.getSelection();
      if (sel && sel.toString()) return;
      // 目录展开时，点正文先收起目录（不翻页）
      if (state.tocOpen) { setSideToc(false); return; }
      var rect = this.getBoundingClientRect();
      var x = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (x < 0.3) { turnPage(-1); }
      else if (x > 0.7) { turnPage(1); }
      else { toggleToolbar(); }
    });

    // 滚动：更新进度条 + 防抖保存
    var scrollTimer = null;
    $('#reader-body').addEventListener('scroll', function () {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () { saveProgress(); refreshBookmarkBtn(); }, 250);
      updateChapterProgressFromScroll();
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) saveProgress(); });
    window.addEventListener('beforeunload', saveProgress);

    // 章节切换
    $('#btn-prev-chapter').addEventListener('click', function () {
      if (!gotoChapter(state.chapterIndex - 1)) toast('已经是第一章了');
    });
    $('#btn-next-chapter').addEventListener('click', function () {
      if (!gotoChapter(state.chapterIndex + 1)) toast('已经是最后一章了');
    });
    function openToc() {
      if (isInnerFold()) { renderSideToc(); toggleSideToc(); }
      else { renderToc(); openOverlay('toc-overlay'); }
    }
    $('#btn-toc').addEventListener('click', openToc);
    $('#btn-chapter-list').addEventListener('click', openToc);
    // 内屏边缘把手：展开目录
    var handle = $('#toc-handle');
    if (handle) handle.addEventListener('click', function () { renderSideToc(); setSideToc(true); });
    $('#btn-more').addEventListener('click', function () { openOverlay('more-overlay'); });

    $('#btn-bookmark').addEventListener('click', toggleBookmark);
    $('#btn-bookmark-list').addEventListener('click', function () { renderBookmarks(); openOverlay('bookmark-overlay'); });

    $('#chapter-progress').addEventListener('input', function (e) {
      var v = parseInt(e.target.value, 10);
      updateChapterProgress(v);
      var body = $('#reader-body');
      body.scrollTop = (body.scrollHeight - body.clientHeight) * v / 100;
    });

    $$('.theme-dot').forEach(function (d) {
      d.addEventListener('click', function () { applyTheme(d.getAttribute('data-theme')); });
    });
    $$('.font-select').forEach(function (sel) {
      sel.addEventListener('change', function () { applyFont(sel.value); });
    });
    $$('.weight-select').forEach(function (sel) {
      sel.addEventListener('change', function () { applyFontWeight(sel.value); });
    });
    $('#font-minus').addEventListener('click', function () { applyFontSize(state.fontSize - 1); });
    $('#font-plus').addEventListener('click', function () { applyFontSize(state.fontSize + 1); });
    $('#m-font-minus').addEventListener('click', function () { applyFontSize(state.fontSize - 1); });
    $('#m-font-plus').addEventListener('click', function () { applyFontSize(state.fontSize + 1); });
    $('#line-minus').addEventListener('click', function () { applyLineHeight(state.lineHeight - 0.1); });
    $('#line-plus').addEventListener('click', function () { applyLineHeight(state.lineHeight + 0.1); });
    $('#m-line-minus').addEventListener('click', function () { applyLineHeight(state.lineHeight - 0.1); });
    $('#m-line-plus').addEventListener('click', function () { applyLineHeight(state.lineHeight + 0.1); });

    $$('.sheet-close').forEach(function (btn) {
      btn.addEventListener('click', function () { closeOverlay(btn.getAttribute('data-close')); });
    });
    $$('.overlay').forEach(function (ov) {
      ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(ov.id); });
    });

    // 导入：真实读取文件
    $('#btn-import').addEventListener('click', function () { openOverlay('import-overlay'); });
    var fileInput = $('#file-input');
    fileInput.addEventListener('change', function (e) { importFiles(e.target.files, e.target); });

    $('#btn-search').addEventListener('click', function () { toast('搜索功能开发中'); });

    // 折叠形态切换（预览用）
    var phone = $('#phone');
    $$('.fold-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-fold');
        if (phone.classList.contains('fold-' + mode)) return;
        var anchor = $('#page-reader').classList.contains('active') ? getReadingAnchor() : null;
        setSideToc(false); // 切换形态时收起目录，避免状态残留
        phone.classList.remove('fold-outer', 'fold-inner');
        phone.classList.add('fold-' + mode);
        $$('.fold-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        requestAnimationFrame(function () { requestAnimationFrame(function () { if (anchor) restoreReadingAnchor(anchor); }); });
        toast(mode === 'inner' ? '已切换到内屏 · 8.12″' : '已切换到外屏 · 6.62″');
      });
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    renderShelf();
    bindEvents();
    var params = new URLSearchParams(location.search);
    var initTheme = params.get('theme') || store.settings.theme || 'blue';
    applyTheme(initTheme);
    applyFont(store.settings.font || 'system');
    applyFontWeight(store.settings.fontWeight || 'normal');
    applyFontSize(store.settings.fontSize || 20);
    applyLineHeight(store.settings.lineHeight || 1.8);

    var isNative = location.hostname === 'appassets.androidplatform.net';
    if (isNative) document.body.classList.add('native-env');

    function applyFold(mode) {
      var phone = $('#phone');
      if (phone.classList.contains('fold-' + mode)) return;
      var anchor = $('#page-reader').classList.contains('active') ? getReadingAnchor() : null;
      setSideToc(false); // 折叠/展开时收起目录，位置由内容锚点恢复
      phone.classList.remove('fold-outer', 'fold-inner');
      phone.classList.add('fold-' + mode);
      $$('.fold-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-fold') === mode); });
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (anchor) restoreReadingAnchor(anchor); }); });
    }
    var initFold = params.get('fold') === 'inner' ? 'inner' : 'outer';
    $('#phone').classList.add('fold-' + initFold);
    $$('.fold-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-fold') === initFold); });

    if (isNative) {
      // 稳健判据：用长边/短边的比例，不受横竖持握影响。
      // Find N5 外屏 2616×1140 → 比例约 2.29；内屏 2480×2248 → 约 1.10。
      // 阈值 1.5：明显细长 = 外屏，接近正方 = 内屏。
      var detectFold = function () {
        var w = window.innerWidth, h = window.innerHeight;
        var ratio = Math.max(w, h) / Math.max(1, Math.min(w, h));
        applyFold(ratio > 1.5 ? 'outer' : 'inner');
      };
      // 防抖：折叠动画期间尺寸会连续变化，稳定后再切换，避免抖动
      var foldTimer = null;
      var scheduleDetect = function () {
        if (foldTimer) clearTimeout(foldTimer);
        foldTimer = setTimeout(function () {
          // 双帧延迟确保读到折叠完成后的最终尺寸
          requestAnimationFrame(function () { requestAnimationFrame(detectFold); });
        }, 80);
      };
      // 暴露给原生 onConfigurationChanged 主动调用
      window.__moduRelayout = scheduleDetect;
      detectFold();
      window.addEventListener('resize', scheduleDetect);
      window.addEventListener('orientationchange', scheduleDetect);
    }
    renderSideToc();
    if (params.get('page') === 'reader') openBook(BOOKS[0]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }

  // 供冒烟测试使用的内部接口（浏览器环境无副作用）
  if (typeof window !== 'undefined') {
    window.__moduTest = { parseTxt: parseTxt, decodeUtf8OrGb: decodeUtf8OrGb, splitParagraphs: splitParagraphs, buildIntroChapters: buildIntroChapters };
  }
})();
