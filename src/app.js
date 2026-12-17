/* 轻阅社区 · 应用逻辑
   Supabase 数据层 + 恒擎云授权登录 + 恒擎云私信拉取
   恒擎云后端约定沿用：dm_messages(from_uid,to_uid,text,created_at)、profiles(uid,username,...) */
(function () {
  'use strict';

  var CONFIG = window.QZW_CONFIG || {};
  var DB = { mode: 'demo', note: '' };
  var state = {
    user: null, hq: null, profile: null,
    stories: [], follows: {}, likes: {}, comments: {}, chapters: {},
    tab: '推荐', view: 'home',
    peers: {},
    dm: { loading: false, msgs: [], convs: [], active: null, source: '', error: '', visited: false }
  };
  var sbClient = null;
  var toastTimer = null;

  var DEMO = {
    stories: [
      { id:'d1', title:'我的同桌是外星人', author:'林小星', initial:'星', time:'12 分钟前',
        grad:'linear-gradient(140deg,#2563eb,#a78bfa)', status:'live',
        excerpt:'她把橡皮借给我的时候说了一句「地球的引力系数其实是 0.7」。我以为她在背课文，直到她在月考数学卷上写下了三种解法……',
        tags:['科幻','校园','连载'], words:'12,480 字', likes:486, comments:97, follows:862,
        cur:12, total:20, next:'第 13 章 · 教导主任的追令我', nextTime:'预计明天 18:00 更新' },
      { id:'d2', title:'奶奶的腌菜坛子', author:'周听雨', initial:'雨', time:'1 小时前',
        grad:'linear-gradient(140deg,#34d399,#6ee7b7)', status:'done',
        excerpt:'坛口有一圈洗不掉的黄渍，奶奶说那是时间腌出来的味道。我每年冬天都会回来掀开盖子闻一闻，那是我最熟悉的季节。',
        tags:['散文','亲情','完结'], words:'3,120 字', likes:902, comments:143, follows:0,
        cur:8, total:8, next:'', nextTime:'' },
      { id:'d3', title:'凌晨四点的煎饼摊', author:'陈默', initial:'默', time:'3 小时前',
        grad:'linear-gradient(140deg,#f59e0b,#fbbf24)', status:'live',
        excerpt:'摊主阿姨的围裙上永远有一块洗不掉的油渍。她说那是因为三点半和四点的火候不一样，得用两只手护着。',
        tags:['写景','市井','连载'], words:'8,905 字', likes:377, comments:64, follows:531,
        cur:5, total:9, next:'第 6 章 · 夜班护士的加蛋', nextTime:'预计周六 21:00 更新' },
      { id:'d4', title:'我们班的数学课代表', author:'许一一', initial:'一', time:'昨天',
        grad:'linear-gradient(140deg,#a78bfa,#c4b5fd)', status:'done',
        excerpt:'她每次发卷子都会把最后一行留给写错的同学。有人说你偏心，她说：错题才是这一堂课真正的答案。',
        tags:['校园','人物','完结'], words:'2,760 字', likes:648, comments:88, follows:0,
        cur:6, total:6, next:'', nextTime:'' },
      { id:'d5', title:'如果有一天我变成猫', author:'苏打', initial:'苏', time:'昨天',
        grad:'linear-gradient(140deg,#f87171,#fca5a5)', status:'live',
        excerpt:'变成猫的第一天我就明白了一件事：人类的很多烦恼，是因为站得太高。趴下来的那一刻，作业本变成了一片温暖的毯子。',
        tags:['脑洞','动物','连载'], words:'6,210 字', likes:521, comments:76, follows:744,
        cur:8, total:15, next:'第 9 章 · 楼下的橘猫大军', nextTime:'预计周日 20:00 更新' }
    ],
    chaps: [
      { n:11, t:'月考卷上的三种解法', m:'3.2 万字 · 昨天' },
      { n:12, t:'值日表上的第九行', m:'3.1 万字 · 昨天' },
      { n:13, t:'教导主任的追令我', m:'预计明天 18:00' }
    ],
    cmts: [
      { n:'路过的秋叶', i:'叶', g:'linear-gradient(140deg,#2563eb,#60a5fa)',
        t:'第 12 章那句「她把地球当成一颗待勘测的行星」，我直接鸡皮疙瘩起来了，作者求速更！', l:64, time:'8 分钟前' },
      { n:'顾晚', i:'晚', g:'linear-gradient(140deg,#f59e0b,#fbbf24)',
        t:'看到一半想起自己初二偷偷写的那本，被我妈当废品卖了，气。', l:21, time:'32 分钟前' },
      { n:'一只柠檬精', i:'柠', g:'linear-gradient(140deg,#34d399,#6ee7b7)',
        t:'这周追更催了两遍，作者记得加更（小声但坚定地举牌）', l:48, time:'1 小时前' }
    ],
    dm: [
      { from_uid:'100000013', from_name:'周天浩', to_uid:'100000000', to_name:'张岳', text:'张岳私信的方式，你自己研究。', created_at:'2026-11-08 18:37' },
      { from_uid:'100000000', from_name:'张岳', to_uid:'100000013', to_name:'周天浩', text:'OK，明天我把开发者中心那版发你。', created_at:'2026-11-09 09:11' },
      { from_uid:'100000013', from_name:'周天浩', to_uid:'100000000', to_name:'张岳', text:'收到。另外轻阅社区那边数据表建好了吗？', created_at:'2026-11-10 08:36' }
    ]
  };

  var ICON_BOOK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';
  var ICON_HEART = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
  var ICON_CHAT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>';
  var SAYS = ['已加入书架，随时回来继续读','分享链接已复制，发给同好吧'];

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------------- Supabase ---------------- */
  function sb() {
    if (sbClient) return sbClient;
    var url = (CONFIG.supabase && CONFIG.supabase.url) || '';
    var key = (CONFIG.supabase && CONFIG.supabase.key) || '';
    if (!url || !key || !window.supabase || !window.supabase.createClient) return null;
    sbClient = window.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qzw_auth' }
    });
    return sbClient;
  }

  function effectiveConfig() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('qzw_config') || 'null'); } catch (e) {}
    if (!saved) return CONFIG;
    return {
      supabase: { url: saved.url || CONFIG.supabase.url, key: saved.key || CONFIG.supabase.key },
      hengqing: CONFIG.hengqing,
      demo: typeof saved.demo === 'boolean' ? saved.demo : !!CONFIG.demo
    };
  }

  function setStatus(kind, title, sub) {
    var led = el('led');
    led.className = 'led' + (kind ? ' ' + kind : '');
    el('status-title').textContent = title;
    el('status-sub').textContent = sub || '';
  }

  function relTime(iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return String(iso).slice(5, 16);
    var d = Math.floor((Date.now() - t) / 1000);
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
    if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
    if (d < 86400 * 3) return Math.floor(d / 86400) + ' 天前';
    return new Date(iso).toLocaleDateString('zh-CN');
  }

  /* ---------------- 启动 ---------------- */
  async function boot() {
    bindUI();
    state.stories = DEMO.stories.map(clone);
    renderFeed();
    renderRank();
    renderDm();
    renderMe();

    var cfg = effectiveConfig();
    if (cfg.demo) {
      DB.mode = 'demo';
      setStatus('demo', '演示模式', 'CONFIG.demo = true');
      return;
    }
    var c = sb();
    if (!c) { DB.mode = 'demo'; setStatus('demo', '演示数据', 'SDK 未加载 / 配置缺失'); return; }
    try {
      var probe = await c.from('writing_profiles').select('auth_id').limit(1);
      if (probe.error) throw probe.error;
      DB.mode = 'live';
      setStatus('live', '已连接 Supabase', (cfg.supabase.url || '').replace('https://', ''));
    } catch (err) {
      DB.mode = 'demo';
      DB.note = ((err && err.code) === 'PGRST205')
        ? '数据库表尚未创建：请执行 supabase/schema.sql'
        : ('后端未就绪：' + ((err && err.message) || err));
      setStatus('demo', '演示数据（后端未就绪）', DB.note);
    }
    try {
      var sess = await c.auth.getSession();
      if (sess.data && sess.data.session) {
        state.user = sess.data.session.user;
        await afterAuth(false);
      }
    } catch (e) {}
    await loadStories();
    renderFeed();
    renderRank();
    renderCfgBox();
  }

  async function loadStories() {
    if (DB.mode !== 'live') { state.stories = DEMO.stories.map(clone); return; }
    var res = await sb().from('stories').select('*').order('created_at', { ascending: false }).limit(60);
    if (res.error) { toast('读取作品失败：' + res.error.message); return; }
    state.stories = (res.data || []).map(mapStory);
    if (state.user) {
      var f = await sb().from('story_follows').select('story_id').eq('user_auth_id', state.user.id);
      if (!f.error) {
        state.follows = {};
        (f.data || []).forEach(function (r) { state.follows[r.story_id] = true; });
      }
      var l = await sb().from('story_likes').select('story_id').eq('user_auth_id', state.user.id);
      if (!l.error) {
        state.likes = {};
        (l.data || []).forEach(function (r) { state.likes[r.story_id] = true; });
      }
    }
    state.stories.forEach(function (s) {
      s.followed = !!state.follows[s.id];
      s.liked = !!state.likes[s.id];
    });
  }

  function mapStory(row) {
    return {
      id: row.id,
      title: row.title,
      author: row.author_name || '匿名同学',
      authorUid: row.author_uid || '',
      initial: (row.author_name || '文').slice(0, 1),
      time: relTime(row.created_at),
      grad: row.author_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)',
      status: row.status === 'done' ? 'done' : 'live',
      excerpt: row.excerpt || '',
      tags: row.tags || [],
      words: (row.words ? Number(row.words).toLocaleString() : '0') + ' 字',
      likes: row.like_count || 0,
      comments: row.comment_count || 0,
      follows: row.follow_count || 0,
      cur: row.cur_chapters || 1,
      total: row.total_chapters || 1,
      next: row.next_chapter || '',
      nextTime: row.next_update_at ? ('预计 ' + relTime(row.next_update_at)) : '',
      raw: row
    };
  }

  /* ---------------- 视图切换 ---------------- */
  function setView(v) {
    state.view = v;
    ['home', 'dm', 'me'].forEach(function (k) {
      el('view-' + k).classList.toggle('on', k === v);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#nav-bottom button'), function (b) {
      b.classList.toggle('on', b.dataset.view === v);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.snav a'), function (a, i) {
      a.classList.toggle('on', i === (v === 'home' ? 0 : v === 'dm' ? 1 : 2));
    });
    if (v === 'dm') { state.dm.visited = true; el('nb-dm-dot').style.display = 'none'; loadDm(); }
    if (v === 'me') renderMe();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- 首页渲染 ---------------- */
  function storyCard(s) {
    var pct = Math.round((s.cur / (s.total || 1)) * 100);
    var prog;
    if (s.status === 'live') {
      prog = '<div class="prog">' +
        '<div class="prog-top"><span>连载进度 <b>' + s.cur + ' / ' + s.total + ' 章</b></span><span>' + esc(s.nextTime || '') + '</span></div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="next-up"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>下一章：<b>' + esc(s.next || '待更新') + '</b></div>' +
        '</div>';
    } else {
      prog = '<div class="prog">' +
        '<div class="prog-top"><span>全 ' + s.total + ' 章已完结</span><span>共 ' + esc(s.words) + '</span></div>' +
        '<div class="bar"><i style="width:100%"></i></div>' +
        '<div class="next-up"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>完结撒花 · 感谢 ' + (s.likes + 120) + ' 位读者的陪伴</div>' +
        '</div>';
    }
    var tags = (s.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('');
    return '<article class="card story">' +
      '<div class="s-head">' +
        '<span class="ava" style="background:' + esc(s.grad) + '">' + esc(s.initial) + '</span>' +
        '<div class="s-who" style="flex:1"><b>' + esc(s.author) + '</b><span>' + esc(s.time) + '</span>' +
          (s.status === 'live' ? '<span class="badge-live">连载中</span>' : '<span class="badge-done">已完结</span>') +
        '</div><span class="words">' + esc(s.words) + '</span>' +
      '</div>' +
      '<a class="s-title" href="javascript:void(0)" onclick="openDrawer(\'' + s.id + '\')">' + esc(s.title) + '</a>' +
      '<p class="s-excerpt">' + esc(s.excerpt) + '</p>' +
      '<div class="s-tags">' + tags + '</div>' + prog +
      '<div class="s-foot">' +
        '<button class="act follow' + (s.followed ? ' on' : '') + '" onclick="toggleFollow(this,\'' + s.id + '\')">' + ICON_BOOK +
          '<span class="lb">' + (s.followed ? '已追更' : '追更') + '</span><span class="num">' + (s.follows + (s.followed ? 1 : 0)) + '</span></button>' +
        '<button class="act like' + (s.liked ? ' on' : '') + '" onclick="toggleLike(this,\'' + s.id + '\')">' + ICON_HEART +
          '<span class="num">' + (s.likes + (s.liked ? 1 : 0)) + '</span></button>' +
        '<button class="act" onclick="openDrawer(\'' + s.id + '\')">' + ICON_CHAT + '<span class="num">' + s.comments + '</span></button>' +
        '<div class="right">' +
          '<button class="act" onclick="say(0)">' + ICON_BOOK + '收藏</button>' +
          '<button class="act" onclick="say(1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/></svg>分享</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderFeed() {
    var items = state.stories.slice();
    if (state.tab === '追更中') items = items.filter(function (s) { return s.status === 'live'; });
    if (state.tab === '完结') items = items.filter(function (s) { return s.status === 'done'; });
    if (state.tab === '最新') items.reverse();
    el('feed').innerHTML = items.map(storyCard).join('');
    el('cnt-rec').textContent = items.length;
  }

  function renderRank() {
    var items = state.stories.slice().sort(function (a, b) { return b.follows - a.follows; }).slice(0, 6);
    var max = items.length ? Math.max.apply(null, items.map(function (s) { return s.follows || 0; })) : 1;
    el('rank').innerHTML = items.map(function (s, i) {
      return '<div class="rank-item"><span class="rk">' + (i + 1) + '</span>' +
        '<div class="rk-info"><b>' + esc(s.title) + '</b><div class="mini"><i style="width:' + Math.round((s.follows / max) * 100) + '%"></i></div></div>' +
        '<span class="rk-num">' + s.follows + '</span></div>';
    }).join('');
  }

  function renderCfgBox() {
    var cfg = effectiveConfig();
    el('cfg-box').innerHTML =
      '<span class="c">// 顶部 CONFIG 配置区</span>\n' +
      '<span class="k">supabase</span>: {\n' +
      '  <span class="k">url</span>: <span class="s">' + esc(cfg.supabase.url || '') + '</span>\n' +
      '},\n' +
      '<span class="k">hengqing</span>: { promoUrl, loginUrl },\n' +
      '<span class="k">mode</span>: <span class="s">' + (DB.mode === 'live' ? 'live' : 'demo') + '</span>';
  }

  /* ---------------- 私信（恒擎云 dm_messages） ---------------- */
  async function loadDm() {
    var root = el('dm-root');
    if (!state.user) { state.dm.error = ''; renderDm(); return; }
    if (!state.hq || !state.hq.uid) {
      state.dm.error = '当前账号没有恒擎云身份（未绑定 UID），无法拉取恒擎云私信。';
      state.dm.msgs = []; state.dm.convs = [];
      renderDm();
      return;
    }
    state.dm.loading = true;
    state.dm.error = '';
    renderDm();
    var uid = String(state.hq.uid);
    var msgs = [];
    var source = '';
    try {
      var res = await sb().from('dm_messages')
        .select('id,from_uid,to_uid,text,packet_id,created_at')
        .or('from_uid.eq.' + uid + ',to_uid.eq.' + uid)
        .order('created_at', { ascending: true }).limit(500);
      if (res.error) throw res.error;
      msgs = res.data || [];
      source = '恒擎云私信表 dm_messages';
    } catch (err) {
      state.dm.error = '实时私信拉取失败：' + ((err && err.message) || err);
      msgs = [];
      try {
        var snap = await fetch((CONFIG.hengqing && CONFIG.hengqing.dmSnapshot) || '');
        if (snap && snap.ok) {
          var arr = JSON.parse(await snap.text());
          msgs = (arr || []).filter(function (m) { return String(m.from) === uid || String(m.to) === uid; })
            .map(function (m) {
              return { id: 'snap-' + m.ts, from_uid: String(m.from), to_uid: String(m.to),
                text: m.text, created_at: m.time, from_name: m.fromName, to_name: m.toName };
            });
          source = '恒擎云历史快照 dm-records.json';
        }
      } catch (e2) {}
    }
    await loadPeerNames();
    state.dm.msgs = msgs;
    state.dm.source = source;
    state.dm.loading = false;
    buildConvs();
    renderDm();
    if (!state.dm.visited && msgs.length) el('nb-dm-dot').style.display = 'block';
    el('cnt-dm').textContent = state.dm.convs.length;
  }

  async function loadPeerNames() {
    try {
      var res = await sb().from('profiles').select('uid,username').limit(300);
      if (res.error || !res.data) return;
      state.peers = {};
      res.data.forEach(function (p) { if (p.uid) state.peers[String(p.uid)] = p.username || ''; });
    } catch (e) {}
  }

  function buildConvs() {
    var uid = String(state.hq && state.hq.uid || '');
    var map = {};
    state.dm.msgs.forEach(function (m) {
      var from = String(m.from_uid), to = String(m.to_uid);
      var peer = from === uid ? to : from;
      var peerName = m.from_name || m.to_name || state.peers[peer] || '';
      if (!map[peer]) map[peer] = { peer: peer, name: peerName || state.peers[peer] || '', last: '', time: '', count: 0 };
      if (!peerName && from === uid) peerName = m.to_name;
      if (m.text) map[peer].last = m.text;
      map[peer].time = m.created_at;
      map[peer].count++;
      if (peerName) map[peer].name = peerName;
    });
    state.dm.convs = Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return String(b.time).localeCompare(String(a.time)); });
    if (state.dm.active) {
      var hit = state.dm.convs.filter(function (c) { return c.peer === state.dm.active; })[0];
      if (hit) state.dm.active = hit;
    }
  }

  function peerName(uid) {
    var hit = state.dm.convs.filter(function (c) { return c.peer === String(uid); })[0];
    if (hit && hit.name) return hit.name;
    return state.peers[String(uid)] || ('UID ' + uid);
  }

  function renderDm() {
    var root = el('dm-root');
    if (state.dm.active) { renderDmThread(root); return; }
    if (!state.user) {
      root.innerHTML = emptyState('恒擎云授权登录',
        '登录后即可直接拉取你在恒擎云的私信，与同学在同一处沟通。',
        '用恒擎云账号授权登录', 'openLogin()', 'chat');
      return;
    }
    if (state.dm.loading) {
      root.innerHTML = '<div class="card empty"><h4>正在拉取恒擎云私信…</h4><p>来源：dm_messages</p></div>';
      return;
    }
    if (state.dm.error && !state.dm.msgs.length) {
      root.innerHTML = emptyState('暂时拉不到恒擎云私信', state.dm.error,
        '去恒擎云查看', 'window.open(\'' + (CONFIG.hengqing && CONFIG.hengqing.loginUrl) + '\',\'_blank\')', 'chat');
      return;
    }
    if (!state.dm.convs.length) {
      root.innerHTML = emptyState('还没有私信',
        '恒擎云账号登录后，这里会显示你在恒擎云收到的私信；给别人发消息也会同步过去。',
        '去恒擎云发第一条', 'window.open(\'' + (CONFIG.hengqing && CONFIG.hengqing.loginUrl) + '\',\'_blank\')', 'chat');
      return;
    }
    var head = '<div class="page-head"><div><h2>私信</h2><p>来自 ' + esc(state.dm.source || '恒擎云') + ' · ' + state.dm.convs.length + ' 个会话</p></div></div>';
    var list = state.dm.convs.map(function (c) {
      return '<div class="card conv" onclick="openDm(\'' + c.peer + '\')">' +
        '<span class="ava" style="background:linear-gradient(140deg,#2563eb,#a78bfa)">' + esc((c.name || c.peer).slice(0, 1)) + '</span>' +
        '<div class="mid"><b>' + esc(c.name || ('UID ' + c.peer)) + '<i>' + esc(c.peer) + '</i></b><p>' + esc(c.last) + '</p></div>' +
        '<span class="rt">' + esc(relTime(c.time)) + '</span></div>';
    }).join('');
    root.innerHTML = head + list;
  }

  function renderDmThread(root) {
    var uid = String(state.hq && state.hq.uid || '');
    var peer = state.dm.active.peer;
    var mine = state.dm.msgs.filter(function (m) { return String(m.from_uid) === uid && String(m.to_uid) === peer; });
    var theirs = state.dm.msgs.filter(function (m) { return String(m.from_uid) === peer && String(m.to_uid) === uid; });
    var bubbles = mine.concat(theirs).sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)); })
      .map(function (m) {
        var isMe = String(m.from_uid) === uid;
        return '<div class="bubble ' + (isMe ? 'me' : 'you') + '">' + esc(m.text) +
          '<div class="t">' + esc(relTime(m.created_at)) + '</div></div>';
      }).join('');
    root.innerHTML =
      '<div class="card chat-head">' +
        '<button class="icon-btn" onclick="closeDm()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>' +
        '<b>' + esc(state.dm.active.name || ('UID ' + peer)) + '</b>' +
        '<span class="pill gray">UID ' + esc(peer) + '</span>' +
      '</div>' +
      '<div class="card chat-body">' + (bubbles || '<div class="empty" style="padding:20px"><p>还没有消息，发一条开始吧</p></div>') + '</div>' +
      '<div class="card chat-input">' +
        '<input id="dm-input" placeholder="发消息给 ' + esc(state.dm.active.name || peer) + '…" onkeydown="if(event.key===\'Enter\')sendDm()" />' +
        '<button class="btn-primary" onclick="sendDm()">发送</button>' +
      '</div>';
  }

  function openDm(peer) {
    var hit = state.dm.convs.filter(function (c) { return c.peer === String(peer); })[0];
    state.dm.active = hit || { peer: String(peer), name: 'UID ' + peer };
    renderDm();
  }
  function closeDm() { state.dm.active = null; renderDm(); }

  async function sendDm() {
    var inp = el('dm-input');
    if (!inp) return;
    var text = inp.value.trim();
    if (!text) { inp.focus(); return; }
    var uid = String(state.hq && state.hq.uid || '');
    var peer = state.dm.active.peer;
    var payload = { from_uid: uid, to_uid: peer, text: text };
    if (DB.mode === 'live') {
      var res = await sb().from('dm_messages').insert(payload);
      if (res.error) { toast('发送失败：' + res.error.message); return; }
      state.dm.msgs.push({ id: 'new-' + Date.now(), from_uid: uid, to_uid: peer, text: text, created_at: new Date().toISOString() });
      buildConvs();
    } else {
      state.dm.msgs.push({ id: 'new-' + Date.now(), from_uid: uid, to_uid: peer, text: text, created_at: new Date().toISOString() });
    }
    inp.value = '';
    renderDm();
    toast('已发送到恒擎云私信');
  }

  /* ---------------- 我的（恒擎云资料） ---------------- */
  function renderMe() {
    var root = el('me-root');
    if (!state.user) {
      root.innerHTML =
        '<div class="page-head"><div><h2>我的</h2><p>登录后显示你的恒擎云资料</p></div></div>' +
        emptyState('还没有登录', '用恒擎云账号授权登录，轻阅社区会自动同步你的 UID、等级、金币与私信。',
          '恒擎云授权登录', 'openLogin()', 'user');
      return;
    }
    var hq = state.hq || {};
    var p = state.profile || {};
    var myStories = state.stories.filter(function (s) { return s.raw && s.raw.author_auth_id === state.user.id; }).length;
    var myFollows = Object.keys(state.follows).length;
    var myCmts = 0;
    var grad = p.avatar_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)';
    var name = p.nickname || (state.user.email || '轻阅同学');
    var banned = hq.banned === true;
    root.innerHTML =
      '<div class="page-head"><div><h2>我的</h2><p>' + (hq.uid ? ('恒擎云 UID ' + esc(hq.uid)) : '轻阅社区账号') + '</p></div></div>' +
      '<div class="card idcard">' +
        '<span class="avatar" style="background:' + esc(grad) + '">' + esc(name.slice(0, 1)) + '</span>' +
        '<div class="who" style="flex:1">' +
          '<b>' + esc(name) + '</b>' +
          '<p>' + (hq.uid ? esc(hq.username || '') + ' · ' + esc(hq.level || '用户') : '尚未关联恒擎云身份') + '</p>' +
          '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap">' +
            (hq.role ? '<span class="pill">' + esc(hq.role) + '</span>' : '') +
            (banned ? '<span class="pill red">已封禁</span>' : '<span class="pill green">正常</span>') +
            (hq.uid ? '<span class="pill gray">UID ' + esc(hq.uid) + '</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card pad" style="margin-top:12px">' +
        '<div class="side-title">轻阅社区</div>' +
        '<div class="prof-stats" style="border-top:none;padding-top:0;margin-top:0">' +
          '<div><b>' + myStories + '</b><small>我的作品</small></div>' +
          '<div><b>' + myFollows + '</b><small>我的追更</small></div>' +
          '<div><b>' + myCmts + '</b><small>我的留言</small></div>' +
        '</div>' +
      '</div>' +

      '<div class="card pad" style="margin-top:12px">' +
        '<div class="side-title">恒擎云资料</div>' +
        (hq.uid
          ? '<dl class="kv">' +
              '<dt>昵称</dt><dd>' + esc(hq.username || '-') + '</dd>' +
              '<dt>恒擎云 UID</dt><dd>' + esc(hq.uid) + '</dd>' +
              '<dt>等级</dt><dd>' + esc(hq.level || '-') + '</dd>' +
              '<dt>角色</dt><dd>' + esc(hq.role || '普通用户') + '</dd>' +
              '<dt>金币</dt><dd>' + esc(hq.coin || 0) + '</dd>' +
              '<dt>余额</dt><dd>¥' + esc(hq.balance || 0) + '</dd>' +
              '<dt>手表 ID</dt><dd>' + esc(hq.watch_id || '-') + '</dd>' +
              '<dt>注册邮箱</dt><dd>' + esc(hq.email || state.user.email || '-') + '</dd>' +
              '<dt>注册时间</dt><dd>' + esc(String(hq.created_at || '').slice(0, 10) || '-') + '</dd>' +
            '</dl>'
          : '<p style="font-size:12.5px;color:var(--ink-3)">当前登录账号在恒擎云没有资料行，私信与等级信息不可用。</p>') +
      '</div>' +

      '<div class="card" style="margin-top:12px">' +
        '<a class="link-row" href="' + esc((CONFIG.hengqing && CONFIG.hengqing.promoUrl) || '#') + '" target="_blank" rel="noopener">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>' +
          '恒擎云官方介绍<span class="go"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></a>' +
        '<a class="link-row" href="' + esc((CONFIG.hengqing && CONFIG.hengqing.loginUrl) || '#') + '" target="_blank" rel="noopener">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>' +
          '在恒擎云登录 / 管理账号<span class="go"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></a>' +
        '<button class="link-row" style="width:100%;text-align:left" onclick="doLogout()">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>' +
          '退出登录<span class="go"></span></button>' +
      '</div>';
  }

  function emptyState(title, desc, btn, action, icon) {
    var ic = icon === 'chat'
      ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>'
      : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>';
    return '<div class="card empty"><div class="ico">' + ic + '</div>' +
      '<h4>' + esc(title) + '</h4><p>' + esc(desc) + '</p>' +
      '<button class="btn-primary" onclick="' + action + '">' + esc(btn) + '</button></div>';
  }

  /* ---------------- 抽屉 ---------------- */
  var currentStory = null;

  function findStory(id) {
    for (var i = 0; i < state.stories.length; i++) {
      if (String(state.stories[i].id) === String(id)) return state.stories[i];
    }
    return null;
  }

  function openDrawer(id) {
    var s = findStory(id);
    if (!s) { toast('未找到该作品'); return; }
    currentStory = s;
    el('d-title').textContent = s.title;
    el('d-meta').textContent = s.author + ' · ' + (s.status === 'live' ? '连载中' : '已完结') + ' · ' + s.words +
      (s.authorUid ? ' · UID ' + s.authorUid : '');
    el('d-ava').textContent = s.initial;
    el('d-ava').style.background = s.grad;
    el('d-follow').innerHTML = ICON_BOOK + (s.followed ? '已追更' : '追更');
    el('d-follow-count').textContent = '已有 ' + (s.follows + (s.followed ? 1 : 0)) + ' 人追更';
    el('mask').classList.add('show');
    el('drawer').classList.add('show');
    document.body.style.overflow = 'hidden';
    loadChapters(s);
    loadComments(s);
  }

  function closeDrawer() {
    el('mask').classList.remove('show');
    el('drawer').classList.remove('show');
    document.body.style.overflow = '';
  }

  async function loadChapters(s) {
    var box = el('chaps');
    if (DB.mode !== 'live') {
      box.innerHTML = DEMO.chaps.map(function (c, i) {
        return '<div class="chap' + (i === DEMO.chaps.length - 1 ? ' latest' : '') + '">' +
          '<span class="no">' + c.n + '</span><span class="ti">' + esc(c.t) + '</span><span class="mt">' + esc(c.m) + '</span></div>';
      }).join('');
      return;
    }
    var res = await sb().from('story_chapters').select('*').eq('story_id', s.id).order('idx');
    if (res.error || !res.data || !res.data.length) {
      box.innerHTML = '<div class="chap"><span class="no">1</span><span class="ti">正文</span><span class="mt">' + esc(s.words) + '</span></div>';
      return;
    }
    box.innerHTML = res.data.map(function (c, i) {
      return '<div class="chap' + (i === res.data.length - 1 ? ' latest' : '') + '">' +
        '<span class="no">' + c.idx + '</span><span class="ti">' + esc(c.title) + '</span>' +
        '<span class="mt">' + (c.words ? Number(c.words).toLocaleString() : 0) + ' 字 · ' + esc(relTime(c.published_at)) + '</span></div>';
    }).join('');
  }

  async function loadComments(s) {
    var box = el('cmts');
    if (DB.mode !== 'live') {
      box.innerHTML = DEMO.cmts.map(function (c, i) { return cmtHtml(c, i); }).join('');
      return;
    }
    var res = await sb().from('story_comments').select('*').eq('story_id', s.id).order('created_at');
    if (res.error) { box.innerHTML = ''; return; }
    box.innerHTML = (res.data || []).map(function (c, i) {
      return cmtHtml({
        n: c.author_name, i: (c.author_name || '文').slice(0, 1),
        g: c.author_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)',
        t: c.content, l: c.like_count || 0, time: relTime(c.created_at)
      }, i);
    }).join('');
  }

  function cmtHtml(c, i) {
    return '<div class="cmt"><span class="ava" style="background:' + esc(c.g) + '">' + esc(c.i) + '</span>' +
      '<div style="flex:1"><div class="c-name">' + esc(c.n) + '<span>' + esc(c.time) + '</span></div><p>' + esc(c.t) + '</p></div>' +
      '<button class="like" onclick="clike(' + i + ')">' + ICON_HEART + '<span class="n">' + c.l + '</span></button></div>';
  }

  async function sendReply() {
    var inp = el('reply-input');
    var v = inp.value.trim();
    if (!v) { toast('先写点什么再发送吧'); inp.focus(); return; }
    if (!state.user) { openLogin('发留言需要先登录'); return; }
    if (DB.mode === 'live' && currentStory) {
      var me = state.profile || {};
      var res = await sb().from('story_comments').insert({
        story_id: currentStory.id,
        author_auth_id: state.user.id,
        author_name: me.nickname || '轻阅同学',
        author_grad: me.avatar_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)',
        content: v
      });
      if (res.error) { toast('留言失败：' + res.error.message); return; }
      await loadComments(currentStory);
      await loadStories();
      renderFeed();
    } else {
      var box = el('cmts');
      var node = document.createElement('div');
      node.innerHTML = cmtHtml({
        n: (state.profile && state.profile.nickname) || '轻阅同学',
        i: ((state.profile && state.profile.nickname) || '文').slice(0, 1),
        g: (state.profile && state.profile.avatar_grad) || 'linear-gradient(140deg,#2563eb,#a78bfa)',
        t: v, l: 0, time: '刚刚'
      }, 0);
      box.insertBefore(node.firstChild, box.firstChild);
    }
    inp.value = '';
    toast('留言已发送，作者会收到通知');
  }

  /* ---------------- 互动 ---------------- */
  function needLogin(reason) {
    if (state.user) return false;
    openLogin(reason || '登录后即可使用');
    return true;
  }

  async function toggleFollow(btn, id) {
    if (needLogin('追更需要先登录，登录后作者更新会第一时间通知你')) return;
    var s = findStory(id);
    if (!s) return;
    var next = !s.followed;
    s.followed = next;
    s.follows = Math.max(0, (s.follows || 0) + (next ? 1 : -1));
    btn.classList.toggle('on', next);
    btn.querySelector('.lb').textContent = next ? '已追更' : '追更';
    btn.querySelector('.num').textContent = s.follows;
    toast(next ? '追更成功！作者更新会第一时间提醒你' : '已取消追更');
    if (DB.mode === 'live') {
      var c = sb();
      if (next) {
        var ins = await c.from('story_follows').insert({ story_id: s.id, user_auth_id: state.user.id });
        if (ins.error) { toast('追更写入失败：' + ins.error.message); await loadStories(); renderFeed(); return; }
      } else {
        await c.from('story_follows').delete().eq('story_id', s.id).eq('user_auth_id', state.user.id);
      }
      await loadStories();
      renderFeed();
    } else {
      if (next) state.follows[id] = true; else delete state.follows[id];
    }
    if (currentStory && String(currentStory.id) === String(id)) {
      el('d-follow-count').textContent = '已有 ' + s.follows + ' 人追更';
      el('d-follow').innerHTML = ICON_BOOK + (next ? '已追更' : '追更');
    }
  }

  function toggleFollowDrawer() {
    if (!currentStory) return;
    var probe = document.createElement('button');
    toggleFollow(probe, currentStory.id);
  }

  async function toggleLike(btn, id) {
    if (needLogin('登录后即可点赞鼓励作者')) return;
    var s = findStory(id);
    if (!s) return;
    var next = !s.liked;
    s.liked = next;
    s.likes = Math.max(0, (s.likes || 0) + (next ? 1 : -1));
    btn.classList.toggle('on', next);
    btn.querySelector('.num').textContent = s.likes;
    if (DB.mode === 'live') {
      var c = sb();
      if (next) {
        var ins = await c.from('story_likes').insert({ story_id: s.id, user_auth_id: state.user.id });
        if (ins.error) toast('点赞写入失败：' + ins.error.message);
      } else {
        await c.from('story_likes').delete().eq('story_id', s.id).eq('user_auth_id', state.user.id);
      }
    }
  }

  function clike(i) {
    var btn = document.getElementById('cl' + i);
    if (!btn) return;
    btn.classList.toggle('on');
    var n = btn.querySelector('.n');
    n.textContent = parseInt(n.textContent, 10) + (btn.classList.contains('on') ? 1 : -1);
  }

  async function publish() {
    if (needLogin('发布作品需要先登录')) return;
    var box = el('box');
    var t = box.value.trim();
    if (!t) { toast('写点什么再发布吧，一句话也行'); box.focus(); return; }
    var me = state.profile || {};
    if (DB.mode === 'live') {
      var title = t.slice(0, 24) + (t.length > 24 ? '…' : '');
      var res = await sb().from('stories').insert({
        author_auth_id: state.user.id,
        author_name: me.nickname || '轻阅同学',
        author_uid: me.hengqing_uid || null,
        author_grad: me.avatar_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)',
        title: title, excerpt: t, body: t, tags: [],
        status: 'live', total_chapters: 8, cur_chapters: 1,
        next_chapter: '第 2 章 · 待续',
        next_update_at: new Date(Date.now() + 3 * 86400000).toISOString(),
        words: t.length
      });
      if (res.error) { toast('发布失败：' + res.error.message); return; }
      await loadStories();
      renderFeed();
      renderRank();
    } else {
      state.stories.unshift({
        id: 'local-' + Date.now(), title: t.slice(0, 24) + (t.length > 24 ? '…' : ''),
        author: (state.profile && state.profile.nickname) || '轻阅同学',
        authorUid: (state.profile && state.profile.hengqing_uid) || '',
        initial: ((state.profile && state.profile.nickname) || '文').slice(0, 1),
        time: '刚刚', grad: 'linear-gradient(140deg,#2563eb,#a78bfa)', status: 'live',
        excerpt: t, tags: ['新发布'], words: t.length + ' 字',
        likes: 0, comments: 0, follows: 0, cur: 1, total: 8,
        next: '第 2 章 · 待续', nextTime: '预计 3 天后更新'
      });
      renderFeed();
    }
    box.value = '';
    toast('发布成功！读者已经看到你的开头了');
  }

  /* ---------------- 恒擎云授权登录 ---------------- */
  function openLogin(reason) {
    el('login-mask').classList.add('show');
    el('login-modal').classList.add('show');
    el('li-err').classList.remove('show');
    if (reason) { el('li-err').textContent = reason; el('li-err').classList.add('show'); }
    setTimeout(function () { el('li-email').focus(); }, 60);
  }
  function closeLogin() {
    el('login-mask').classList.remove('show');
    el('login-modal').classList.remove('show');
  }
  function showErr(msg) {
    var e = el('li-err');
    e.textContent = msg;
    e.classList.add('show');
  }
  function authErrText(msg) {
    var m = String(msg || '');
    if (/Invalid login credentials/i.test(m)) return '恒擎云账号或密码不正确，请重试';
    if (/email not confirmed/i.test(m)) return '该邮箱尚未验证，请先到恒擎云完成邮箱验证';
    if (/User already registered/i.test(m)) return '该邮箱已注册，直接登录即可';
    if (/fetch|network|Failed to fetch/i.test(m)) return '网络异常，请检查网络后重试';
    return m || '授权失败，请稍后再试';
  }

  async function doLogin() {
    var email = el('li-email').value.trim();
    var pass = el('li-pass').value;
    if (!email || !pass) { showErr('请填写恒擎云账号与密码'); return; }
    var c = sb();
    if (!c) { showErr('Supabase SDK 未加载，请检查网络'); return; }
    showErr('正在与恒擎云核对身份…');
    var r = await c.auth.signInWithPassword({ email: email, password: pass });
    if (r.error) { showErr(authErrText(r.error.message)); return; }
    await afterAuth(true);
  }

  async function doRegister() {
    var email = el('li-email').value.trim();
    var pass = el('li-pass').value;
    if (!email || pass.length < 8) { showErr('注册需要邮箱与至少 8 位密码'); return; }
    var c = sb();
    if (!c) { showErr('Supabase SDK 未加载'); return; }
    showErr('正在创建账号…');
    var r = await c.auth.signUp({ email: email, password: pass });
    if (r.error) { showErr(authErrText(r.error.message)); return; }
    if (!r.data.session) { showErr('注册成功，请先到邮箱完成验证再登录'); return; }
    await afterAuth(true, '注册成功');
  }

  async function afterAuth(notify, msg) {
    var c = sb();
    var sess = await c.auth.getSession();
    if (!sess.data || !sess.data.session) { showErr('会话创建失败'); return; }
    state.user = sess.data.session.user;

    var hq = null;
    try {
      var p = await c.from('profiles')
        .select('uid,username,email,level,role,coin,balance,watch_id,banned,created_at')
        .eq('auth_id', state.user.id).maybeSingle();
      if (!p.error && p.data) hq = p.data;
    } catch (e) {}
    state.hq = hq;

    var nickname = (hq && hq.username) || (state.user.email || '轻阅同学').split('@')[0];
    var grad = hq ? 'linear-gradient(140deg,#2563eb,#a78bfa)' : 'linear-gradient(140deg,#6b7280,#9ca3af)';
    state.profile = {
      nickname: nickname,
      hengqing_uid: hq ? hq.uid : '',
      level: hq ? (hq.level || '用户') : '轻阅同学',
      avatar_grad: grad
    };

    if (DB.mode === 'live') {
      try {
        await c.from('writing_profiles').upsert({
          auth_id: state.user.id,
          hengqing_uid: hq ? hq.uid : null,
          nickname: nickname,
          level: state.profile.level,
          avatar_grad: grad,
          updated_at: new Date().toISOString()
        }, { onConflict: 'auth_id' });
      } catch (e) {}
    }

    renderAuth();
    await loadStories();
    renderFeed();
    renderRank();
    renderMe();
    toast(msg || ('授权成功，欢迎回来 · ' + nickname));
    setTimeout(closeLogin, 800);
    if (hq) { state.dm.msgs = []; state.dm.convs = []; state.dm.visited = false; loadDm(); }
  }

  function renderAuth() {
    var slot = el('auth-slot');
    if (!state.user) {
      slot.innerHTML = '<button class="btn-login" onclick="openLogin()">登录 / 授权</button>';
      el('prof-card').innerHTML =
        '<div class="avatar" style="background:linear-gradient(140deg,#2563eb,#a78bfa)">轻</div>' +
        '<h3>未登录</h3><p>用恒擎云账号授权后同步资料</p>' +
        '<div class="prof-stats"><div><b>0</b><small>作品</small></div><div><b>0</b><small>追更</small></div><div><b>0</b><small>留言</small></div></div>' +
        '<button class="btn-primary" style="width:100%;margin-top:12px;justify-content:center" onclick="openLogin()">恒擎云授权登录</button>';
      return;
    }
    var p = state.profile || {};
    var hq = state.hq || {};
    slot.innerHTML =
      '<a class="me" href="#" onclick="setView(\'me\');return false;" title="恒擎云 UID ' + esc(p.hengqing_uid || '-') + '">' +
        '<span class="ava" style="width:26px;height:26px;border-radius:8px;font-size:12px;background:' + esc(p.avatar_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)') + '">' + esc((p.nickname || '文').slice(0, 1)) + '</span>' +
        '<span>' + esc(p.nickname || '轻阅同学') + '</span>' +
        (p.hengqing_uid ? '<span class="hq-badge">恒擎云 ' + esc(p.hengqing_uid) + '</span>' : '') +
      '</a>';
    var myStories = state.stories.filter(function (s) { return s.raw && s.raw.author_auth_id === state.user.id; }).length;
    el('prof-card').innerHTML =
      '<div class="avatar" style="background:' + esc(p.avatar_grad || 'linear-gradient(140deg,#2563eb,#a78bfa)') + '">' + esc((p.nickname || '文').slice(0, 1)) + '</div>' +
      '<h3>' + esc(p.nickname || '轻阅同学') + '</h3>' +
      '<p>' + (hq.uid ? ('恒擎云 UID ' + esc(hq.uid) + ' · ' + esc(hq.level || '用户')) : '轻阅社区账号') + '</p>' +
      '<div class="prof-stats">' +
        '<div><b>' + myStories + '</b><small>作品</small></div>' +
        '<div><b>' + (hq.coin || 0) + '</b><small>恒擎云金币</small></div>' +
        '<div><b>' + Object.keys(state.follows).length + '</b><small>追更</small></div>' +
      '</div>' +
      '<button class="btn-primary" style="width:100%;margin-top:12px;justify-content:center" onclick="setView(\'me\')">查看我的</button>';
  }

  async function doLogout() {
    var c = sb();
    if (c) { try { await c.auth.signOut(); } catch (e) {} }
    state.user = null; state.hq = null; state.profile = null;
    state.follows = {}; state.likes = {};
    state.dm = { loading: false, msgs: [], convs: [], active: null, source: '', error: '', visited: false };
    renderAuth();
    renderMe();
    renderDm();
    await loadStories();
    renderFeed();
    renderRank();
    toast('已退出登录');
  }

  /* ---------------- 配置面板 ---------------- */
  function openCfg() {
    var cfg = effectiveConfig();
    el('cfg-url').value = cfg.supabase.url || '';
    el('cfg-key').value = cfg.supabase.key || '';
    el('cfg-demo').checked = !!cfg.demo;
    el('cfg-mask').classList.add('show');
    el('cfg-modal').classList.add('show');
  }
  function closeCfg() {
    el('cfg-mask').classList.remove('show');
    el('cfg-modal').classList.remove('show');
  }
  function saveCfg() {
    localStorage.setItem('qzw_config', JSON.stringify({
      url: el('cfg-url').value.trim(),
      key: el('cfg-key').value.trim(),
      demo: el('cfg-demo').checked
    }));
    closeCfg();
    toast('配置已保存，正在重新连接…');
    setTimeout(function () { location.reload(); }, 600);
  }

  /* ---------------- 杂项 ---------------- */
  function say(i) { toast(SAYS[i]); }
  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function filterTab(tab) {
    state.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) {
      x.classList.toggle('on', x.dataset.tab === tab);
    });
    renderFeed();
  }

  function bindUI() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { filterTab(t.dataset.tab); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      closeDrawer(); closeLogin(); closeCfg();
    });
  }

  window.setView = setView;
  window.openDrawer = openDrawer;
  window.closeDrawer = closeDrawer;
  window.openLogin = openLogin;
  window.closeLogin = closeLogin;
  window.doLogin = doLogin;
  window.doRegister = doRegister;
  window.doLogout = doLogout;
  window.toggleFollow = toggleFollow;
  window.toggleFollowDrawer = toggleFollowDrawer;
  window.toggleLike = toggleLike;
  window.clike = clike;
  window.sendReply = sendReply;
  window.publish = publish;
  window.say = say;
  window.toast = toast;
  window.filterTab = filterTab;
  window.openCfg = openCfg;
  window.closeCfg = closeCfg;
  window.saveCfg = saveCfg;
  window.loadDm = loadDm;
  window.openDm = openDm;
  window.closeDm = closeDm;
  window.sendDm = sendDm;

  boot();
})();
