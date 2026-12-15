/* ==================== 墨读 Reader · 原型逻辑 ==================== */
(function () {
  'use strict';

  /* ---------- 模拟书籍数据 ---------- */
  var BOOKS = [
    { id: 'santi',   title: '三体',       author: '刘慈欣',   progress: 42, status: 'reading', cover: 'linear-gradient(145deg,#2b3a55,#16203a)' },
    { id: 'lplm',    title: '狼图腾',     author: '姜戎',     progress: 68, status: 'reading', cover: 'linear-gradient(145deg,#6b7c5a,#3d4a30)' },
    { id: 'bjt',     title: '边城',       author: '沈从文',   progress: 100, status: 'done',   cover: 'linear-gradient(145deg,#8a9ba8,#5b6d7a)' },
    { id: 'hybg',    title: '活着',       author: '余华',     progress: 15, status: 'reading', cover: 'linear-gradient(145deg,#b8623c,#7d3a22)' },
    { id: 'mzzh',    title: '明朝那些事儿', author: '当年明月', progress: 100, status: 'done', cover: 'linear-gradient(145deg,#a8863f,#6e5620)' },
    { id: 'sgyy',    title: '三国演义',   author: '罗贯中',   progress: 0,  status: 'reading', cover: 'linear-gradient(145deg,#7a4b3a,#4a2c20)' }
  ];

  /* ---------- 示例章节正文 ---------- */
  var CHAPTERS = [
    { title: '第一章 疯狂年代', text: [
      '文化大革命开始那年，我十六岁。那时候，红卫兵的口号声和广播里反复播放的语录，几乎占据了整个夏天的每一个角落。',
      '叶文洁站在观测站的窗前，看着远处的山脊线。作为天体物理学家，她此刻的思绪却完全不在那些遥远的星系上。父亲的死，像一道无法愈合的伤口，反复撕扯着她的神经。',
      '“你可以选择遗忘。”有人这样对她说，但她做不到。那些记忆像钢针一样扎在脑海里，每一次回忆都带来新的痛楚。',
      '红岸基地的轮廓在暮色中显得格外冷峻。巨大的天线指向天空，仿佛在向宇宙深处发出无声的质问。',
      '当天夜里，叶文洁第一次真正注意到太阳这个巨大的能量放大器。一个大胆而疯狂的念头，在她心中悄然成形。'
    ]},
    { title: '第二章 红岸基地', text: [
      '红岸基地隐藏在大兴安岭的深处，周围是终年不化的冻土和茂密的原始森林。从外面看，它只是一个普通的军事科研单位。',
      '叶文洁被分配到这里的理由，官方说法是“工作需要”。但她心里清楚，这更像是一种放逐——把她从那些政治漩涡中彻底隔离出去。',
      '基地的生活单调而规律。每天清晨，她会被广播叫醒，然后沿着固定的路线走到食堂，再走到实验室。三点一线，周而复始。',
      '直到有一天，她在资料室里发现了一份被遗忘的技术档案，里面记录着关于太阳能量镜像效应的研究。'
    ]},
    { title: '第三章 寂静的春天', text: [
      '信号发出去的那一刻，整个控制室陷入了死一般的寂静。所有人都屏住了呼吸，盯着示波器上那条跳动的曲线。',
      '八分钟后，回波出现了。那是一个完全不符合自然规律的信号——它带着明显的智能特征。',
      '“有人在那里。”有人低声说。声音里带着敬畏和一丝不易察觉的恐惧。',
      '叶文洁盯着屏幕，眼眶微微发热。她想到了父亲，想到了这些年来所有的苦难，忽然觉得这一切都有了某种说不清的意义。'
    ]}
  ];

  /* ---------- 可选字体 ---------- */
  var FONTS = {
    system: '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
    song: '"Songti SC", "SimSun", "宋体", serif',
    hei: '"PingFang SC", "Microsoft YaHei", "Heiti SC", sans-serif',
    kai: '"Kaiti SC", "KaiTi", "楷体", STKaiti, serif'
  };

  /* ---------- DOM 快捷引用 ---------- */
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 本地存储（进度 + 书签） ---------- */
  var STORE_KEY = 'modu_reader_data_v1';
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : { progress: {}, bookmarks: {}, settings: {} };
    } catch (e) { return { progress: {}, bookmarks: {}, settings: {} }; }
  }
  function saveStore(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) {}
  }
  var store = loadStore();
  if (!store.progress) store.progress = {};
  if (!store.bookmarks) store.bookmarks = {};
  if (!store.settings) store.settings = {};

  var state = {
    currentBook: BOOKS[0],
    chapterIndex: 0,
    theme: 'blue',
    fontFamily: 'system',
    fontSize: 20,
    lineHeight: 1.8,
    filter: 'all'
  };

  /* ---------- 工具函数 ---------- */
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove('show'); }, 1800);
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
      if (state.filter === 'reading') return b.status === 'reading' && b.progress < 100;
      if (state.filter === 'done') return b.progress === 100;
      return true;
    });
    grid.innerHTML = '';
    list.forEach(function (b) {
      var item = document.createElement('div');
      item.className = 'book-item';
      item.innerHTML =
        '<div class="book-cover" style="background:' + b.cover + '">' +
          '<span>' + b.title.charAt(0) + '</span>' +
          (b.progress > 0 && b.progress < 100 ? '<span class="book-badge">' + b.progress + '%</span>' : '') +
          (b.progress === 100 ? '<span class="book-badge">已读完</span>' : '') +
          '<div class="book-progress-mini"><i style="width:' + b.progress + '%"></i></div>' +
        '</div>' +
        '<div class="book-title">' + b.title + '</div>' +
        '<div class="book-author">' + b.author + '</div>';
      item.addEventListener('click', function () { openBook(b); });
      grid.appendChild(item);
    });
    var reading = BOOKS.filter(function (b) { return b.progress > 0 && b.progress < 100; }).length;
    $('#shelf-footer').textContent = '共 ' + BOOKS.length + ' 本书 · ' + reading + ' 本在读';
    // 更新"继续阅读"卡片为最近阅读的书
    var lastId = null, lastTime = 0;
    for (var id in store.progress) {
      if (store.progress[id].time > lastTime) { lastTime = store.progress[id].time; lastId = id; }
    }
    if (lastId) {
      var lastBook = BOOKS.filter(function (b) { return b.id === lastId; })[0];
      var p = store.progress[lastId];
      if (lastBook) {
        $('#continue-title').textContent = lastBook.title;
        $('#continue-cover').textContent = lastBook.title.charAt(0);
        $('#continue-progress').textContent = '已读 ' + p.percent + '% · ' + (CHAPTERS[p.chapter] ? CHAPTERS[p.chapter].title : '第' + (p.chapter + 1) + '章');
        $('#continue-bar').style.width = p.percent + '%';
        $('#btn-continue').onclick = (function (bk) { return function () { openBook(bk); }; })(lastBook);
        $('#continue-card').onclick = (function (bk) { return function () { openBook(bk); }; })(lastBook);
      }
    }
  }

  /* ---------- 进度记忆 ---------- */
  function saveProgress() {
    var id = state.currentBook.id;
    var body = $('#reader-body');
    var max = Math.max(1, body.scrollHeight - body.clientHeight);
    var pct = Math.min(100, Math.round(body.scrollTop / max * 100));
    store.progress[id] = {
      chapter: state.chapterIndex,
      scroll: body.scrollTop,
      percent: pct,
      time: Date.now()
    };
    saveStore(store);
  }
  function getProgress(id) { return store.progress[id] || null; }

  /* ---------- 折叠屏：内容锚点（切屏时按段落定位，而非像素偏移） ---------- */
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
    if (state.chapterIndex !== anchor.chapter) {
      state.chapterIndex = anchor.chapter;
      renderChapter();
    }
    var ps = $$('#chapter-content p');
    var p = ps[anchor.pIndex];
    if (p) {
      $('#reader-body').scrollTop = p.offsetTop + p.offsetHeight * (anchor.ratio || 0);
    }
  }

  /* ---------- 打开书籍 ---------- */
  function openBook(book) {
    saveProgress(); // 保存上一本的位置
    state.currentBook = book;
    var p = getProgress(book.id);
    state.chapterIndex = p ? (p.chapter || 0) : 0;
    $('#reader-title').textContent = book.title;
    renderChapter();
    // 恢复滚动位置
    if (p && p.scroll) {
      var body = $('#reader-body');
      // 用 rAF 等 DOM 渲染完再恢复
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { body.scrollTop = p.scroll; });
      });
    }
    renderToc();
    refreshBookmarkBtn();
    switchPage('reader');
    $('#reader-top').classList.remove('show');
    $('#reader-bottom').classList.remove('show');
  }

  function renderChapter() {
    var ch = CHAPTERS[state.chapterIndex];
    $('#chapter-title').textContent = ch.title;
    var html = '';
    ch.text.forEach(function (p) { html += '<p>' + p + '</p>'; });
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

  function renderToc() {
    var list = $('#toc-list');
    list.innerHTML = '';
    CHAPTERS.forEach(function (ch, i) {
      var item = document.createElement('div');
      item.className = 'toc-item' + (i === state.chapterIndex ? ' active' : '');
      item.innerHTML = '<span>' + ch.title + '</span><small>' + (i === state.chapterIndex ? '阅读中' : '') + '</small>';
      item.addEventListener('click', function () {
        state.chapterIndex = i;
        renderChapter();
        saveProgress();
        renderToc();
        refreshBookmarkBtn();
        closeOverlay('toc-overlay');
      });
      list.appendChild(item);
    });
    // 同步内屏常驻侧栏目录
    renderSideToc();
  }

  function renderSideToc() {
    var list = $('#side-toc-list');
    if (!list) return;
    list.innerHTML = '';
    CHAPTERS.forEach(function (ch, i) {
      var item = document.createElement('div');
      item.className = 'side-toc-item' + (i === state.chapterIndex ? ' active' : '');
      item.textContent = ch.title;
      item.addEventListener('click', function () {
        state.chapterIndex = i;
        renderChapter();
        saveProgress();
        renderToc();
        refreshBookmarkBtn();
      });
      list.appendChild(item);
    });
  }

  /* ---------- 书签系统 ---------- */
  function getBookmarks(id) { return store.bookmarks[id] || []; }
  function currentExcerpt() {
    var ps = $$('#chapter-content p');
    var body = $('#reader-body');
    var top = body.scrollTop;
    // 取当前视口附近的第一段作为摘要
    for (var i = 0; i < ps.length; i++) {
      if (ps[i].offsetTop > top - 40) {
        return ps[i].textContent.slice(0, 60);
      }
    }
    return ps.length ? ps[ps.length - 1].textContent.slice(0, 60) : '';
  }
  function refreshBookmarkBtn() {
    var marks = getBookmarks(state.currentBook.id);
    var exists = marks.some(function (m) {
      return m.chapter === state.chapterIndex && m.excerpt === currentExcerpt();
    });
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
    if (idx >= 0) {
      marks.splice(idx, 1);
      toast('已删除书签');
    } else {
      var ch = CHAPTERS[state.chapterIndex];
      marks.push({
        chapter: state.chapterIndex,
        scroll: $('#reader-body').scrollTop,
        excerpt: excerpt,
        chapterTitle: ch.title,
        time: Date.now()
      });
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
        '<div class="bookmark-info"><b>' + (m.chapterTitle || '第' + (m.chapter + 1) + '章') + '</b>' +
        '<p>' + (m.excerpt || '（无摘录）') + '</p>' +
        '<small>' + new Date(m.time).toLocaleString('zh-CN') + '</small></div>' +
        '<button class="bookmark-del" data-idx="' + i + '" aria-label="删除">×</button>';
      item.addEventListener('click', function (e) {
        if (e.target.closest('.bookmark-del')) return;
        state.chapterIndex = m.chapter;
        renderChapter();
        renderToc();
        var body = $('#reader-body');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { body.scrollTop = m.scroll || 0; });
        });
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
        saveStore(store);
        renderBookmarks();
        refreshBookmarkBtn();
        toast('已删除书签');
      });
    });
  }

  /* ---------- 主题与排版 ---------- */
  function applyTheme(theme) {
    state.theme = theme;
    store.settings.theme = theme;
    saveStore(store);
    document.documentElement.setAttribute('data-theme', theme);
    $$('.theme-dot').forEach(function (d) {
      d.classList.toggle('active', d.getAttribute('data-theme') === theme);
    });
  }

  function applyFont(font) {
    state.fontFamily = font;
    store.settings.font = font;
    saveStore(store);
    document.documentElement.style.setProperty('--reader-font', FONTS[font] || FONTS.system);
    var sels = $$('.font-select');
    for (var i = 0; i < sels.length; i++) sels[i].value = font;
  }

  function applyFontSize(size) {
    state.fontSize = Math.max(14, Math.min(32, size));
    store.settings.fontSize = state.fontSize;
    saveStore(store);
    document.documentElement.style.setProperty('--reader-font-size', state.fontSize + 'px');
    $('#font-size-val').textContent = state.fontSize;
    $('#m-font-size-val').textContent = state.fontSize;
  }

  function applyLineHeight(lh) {
    state.lineHeight = Math.max(1.2, Math.min(2.6, Math.round(lh * 10) / 10));
    store.settings.lineHeight = state.lineHeight;
    saveStore(store);
    document.documentElement.style.setProperty('--reader-line-height', state.lineHeight);
    $('#line-height-val').textContent = state.lineHeight;
    $('#m-line-height-val').textContent = state.lineHeight;
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 底部导航
    $$('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.nav-item').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        switchPage(btn.getAttribute('data-page'));
      });
    });

    // 书架筛选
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

    // 阅读页返回
    $('#btn-back').addEventListener('click', function () {
      $$('.nav-item').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-page') === 'shelf'); });
      switchPage('shelf');
    });

    // 中央点击区：切换工具栏
    $('#tap-zone').addEventListener('click', function () {
      $('#reader-top').classList.toggle('show');
      $('#reader-bottom').classList.toggle('show');
    });
    $('#reader-body').addEventListener('click', function (e) {
      if (e.target.closest('.chapter-content')) {
        $('#reader-top').classList.toggle('show');
        $('#reader-bottom').classList.toggle('show');
      }
    });

    // 章节切换
    $('#btn-prev-chapter').addEventListener('click', function () {
      if (state.chapterIndex > 0) { state.chapterIndex--; renderChapter(); saveProgress(); refreshBookmarkBtn(); }
      else toast('已经是第一章了');
    });
    $('#btn-next-chapter').addEventListener('click', function () {
      if (state.chapterIndex < CHAPTERS.length - 1) { state.chapterIndex++; renderChapter(); saveProgress(); refreshBookmarkBtn(); }
      else toast('已经是最后一章了');
    });
    $('#btn-toc').addEventListener('click', function () { renderToc(); openOverlay('toc-overlay'); });
    $('#btn-chapter-list').addEventListener('click', function () { renderToc(); openOverlay('toc-overlay'); });
    $('#btn-more').addEventListener('click', function () { openOverlay('more-overlay'); });

    // 书签
    $('#btn-bookmark').addEventListener('click', toggleBookmark);
    $('#btn-bookmark-list').addEventListener('click', function () { renderBookmarks(); openOverlay('bookmark-overlay'); });

    // 滚动时节流保存进度（250ms 防抖）
    var scrollTimer = null;
    $('#reader-body').addEventListener('scroll', function () {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () { saveProgress(); refreshBookmarkBtn(); }, 250);
      updateChapterProgressFromScroll();
    });
    // 离开阅读页/切后台时立即保存
    $('#btn-back').addEventListener('click', saveProgress);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) saveProgress();
    });
    window.addEventListener('beforeunload', saveProgress);

    // 进度条
    $('#chapter-progress').addEventListener('input', function (e) {
      updateChapterProgress(parseInt(e.target.value, 10));
    });

    // 主题切换（设置页 + 阅读页弹层）
    $$('.theme-dot').forEach(function (d) {
      d.addEventListener('click', function () { applyTheme(d.getAttribute('data-theme')); });
    });

    // 字体切换
    $$('.font-select').forEach(function (sel) {
      sel.addEventListener('change', function () { applyFont(sel.value); });
    });

    // 字号 / 行距
    $('#font-minus').addEventListener('click', function () { applyFontSize(state.fontSize - 1); });
    $('#font-plus').addEventListener('click', function () { applyFontSize(state.fontSize + 1); });
    $('#m-font-minus').addEventListener('click', function () { applyFontSize(state.fontSize - 1); });
    $('#m-font-plus').addEventListener('click', function () { applyFontSize(state.fontSize + 1); });
    $('#line-minus').addEventListener('click', function () { applyLineHeight(state.lineHeight - 0.1); });
    $('#line-plus').addEventListener('click', function () { applyLineHeight(state.lineHeight + 0.1); });
    $('#m-line-minus').addEventListener('click', function () { applyLineHeight(state.lineHeight - 0.1); });
    $('#m-line-plus').addEventListener('click', function () { applyLineHeight(state.lineHeight + 0.1); });

    // 关闭弹层
    $$('.sheet-close').forEach(function (btn) {
      btn.addEventListener('click', function () { closeOverlay(btn.getAttribute('data-close')); });
    });
    $$('.overlay').forEach(function (ov) {
      ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(ov.id); });
    });

    // 导入按钮
    $('#btn-import').addEventListener('click', function () { openOverlay('import-overlay'); });
    $('#file-input').addEventListener('change', function (e) {
      var files = e.target.files;
      if (!files || !files.length) return;
      var names = Array.prototype.map.call(files, function (f) { return f.name; }).join('、');
      toast('已选择 ' + files.length + ' 个文件：' + names);
      closeOverlay('import-overlay');
    });

    // 搜索按钮
    $('#btn-search').addEventListener('click', function () { toast('搜索功能开发中'); });

    // 折叠屏形态切换（外屏 ↔ 内屏），保持阅读位置连续
    var phone = $('#phone');
    $$('.fold-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-fold');
        if (phone.classList.contains('fold-' + mode)) return;
        // 切屏前记录内容锚点
        var anchor = $('#page-reader').classList.contains('active') ? getReadingAnchor() : null;
        // 切换形态 class
        phone.classList.remove('fold-outer', 'fold-inner');
        phone.classList.add('fold-' + mode);
        $$('.fold-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        // 切屏后按锚点恢复（等布局重排完成）
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (anchor) restoreReadingAnchor(anchor);
            toast(mode === 'inner' ? '已切换到内屏 · 8.12″' : '已切换到外屏 · 6.62″');
          });
        });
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
    applyFontSize(store.settings.fontSize || 20);
    applyLineHeight(store.settings.lineHeight || 1.8);
    // 原生 APK 环境：WebViewAssetLoader 的 host 为 appassets.androidplatform.net
    var isNative = location.hostname === 'appassets.androidplatform.net';
    if (isNative) document.body.classList.add('native-env');

    function applyFold(mode) {
      var phone = $('#phone');
      if (phone.classList.contains('fold-' + mode)) return;
      var anchor = $('#page-reader').classList.contains('active') ? getReadingAnchor() : null;
      phone.classList.remove('fold-outer', 'fold-inner');
      phone.classList.add('fold-' + mode);
      $$('.fold-btn').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-fold') === mode);
      });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { if (anchor) restoreReadingAnchor(anchor); });
      });
    }

    var initFold = params.get('fold') === 'inner' ? 'inner' : 'outer';
    $('#phone').classList.add('fold-' + initFold);
    $$('.fold-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-fold') === initFold);
    });

    if (isNative) {
      // 真机：按屏幕宽高比自动判定形态（内屏近正方形 ratio<1.3，外屏细长 ratio>1.8）
      var detectFold = function () {
        var ratio = window.innerWidth / Math.max(1, window.innerHeight);
        applyFold(ratio < 1.4 ? 'inner' : 'outer');
      };
      detectFold();
      window.addEventListener('resize', detectFold);
    }

    renderSideToc();
    if (params.get('page') === 'reader') openBook(BOOKS[0]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
