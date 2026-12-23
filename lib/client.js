window.__ModuleLoader__.load({
  id: 'dsh-knowledge-os',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useMemo, useCallback } = React;
    const API = '/api/knowledge-platform';
    try {
      if (!document.getElementById('kp-katex-style')) {
        const link = document.createElement('link');
        link.id = 'kp-katex-style'; link.rel = 'stylesheet'; link.href = API + '/assets/katex/katex.min.css';
        document.head.appendChild(link);
      }
    } catch { /* stylesheet loading is best-effort */ }

    const CSS = `
.kp-root { --kp-accent: var(--dsw-alias-state-business-primary, #4f6df5); --kp-accent2:#7c5cff; --kp-bg:var(--dsw-alias-bg-base,#fff); --kp-layer:var(--dsw-alias-bg-layer-1,#f7f8fb); --kp-layer2:var(--dsw-alias-bg-layer-2,#eef1f7); --kp-border:var(--dsw-alias-border-l1,#e6e9f1); --kp-border2:var(--dsw-alias-border-l2,#d5dbe8); --kp-text:var(--dsw-alias-label-primary,#18212f); --kp-text2:var(--dsw-alias-label-secondary,#5c687d); --kp-text3:var(--dsw-alias-label-tertiary,#8994a8); --kp-green:var(--dsw-alias-state-success-primary,#18a36b); --kp-red:var(--dsw-alias-state-error-primary,#e5484d); --kp-amber:var(--dsw-alias-state-warn-primary,#e59a16); --kp-shadow:var(--dsw-shadow-lv1,0 6px 20px rgba(30,45,90,.08)); color:var(--kp-text); background:var(--kp-bg); height:100%; min-height:0; display:flex; flex-direction:column; position:relative; isolation:isolate; font-family:var(--dsw-font-family,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif); font-size:14px; line-height:1.55; overflow:hidden; }
.kp-root * { box-sizing:border-box; }
.kp-root button,.kp-root input,.kp-root textarea,.kp-root select { font:inherit; }
.kp-root button { color:inherit; }
.kp-root ::selection { background:color-mix(in srgb,var(--kp-accent) 24%,transparent); }
.kp-scroll { scrollbar-width:thin; scrollbar-color:color-mix(in srgb,var(--kp-text3) 35%,transparent) transparent; }
.kp-header { flex:0 0 auto; min-height:68px; padding:0 28px; display:flex; align-items:center; gap:24px; border-bottom:1px solid var(--kp-border); background:color-mix(in srgb,var(--kp-bg) 88%,transparent); backdrop-filter:blur(12px); z-index:20; }
.kp-brand { display:flex; align-items:center; gap:11px; min-width:max-content; }
.kp-logo { width:36px; height:36px; border-radius:12px; display:grid; place-items:center; color:#fff; background:linear-gradient(145deg,#6077ff,#3f50e8 62%,#3636c9); box-shadow:0 5px 14px color-mix(in srgb,var(--kp-accent) 30%,transparent); }
.kp-brand-name { font-size:16px; font-weight:750; letter-spacing:.2px; line-height:1.2; }
.kp-brand-sub { font-size:10px; letter-spacing:1.5px; color:var(--kp-text3); font-weight:650; text-transform:uppercase; margin-top:3px; }
.kp-tabs { display:flex; gap:3px; padding:4px; border-radius:14px; background:var(--kp-layer2); }
.kp-tab { border:0; background:transparent; padding:8px 15px; border-radius:10px; display:flex; align-items:center; gap:7px; font-size:13.5px; font-weight:600; color:var(--kp-text2); cursor:pointer; transition:all .16s ease; white-space:nowrap; }
.kp-tab:hover { color:var(--kp-text); background:color-mix(in srgb,var(--kp-bg) 55%,transparent); }
.kp-tab.active { color:var(--kp-accent); background:var(--kp-bg); box-shadow:0 2px 8px rgba(35,48,96,.09); }
.kp-header-right { margin-left:auto; display:flex; align-items:center; gap:10px; }
.kp-ai-chip { display:flex; align-items:center; gap:6px; font-size:12px; color:var(--kp-text2); padding:5px 10px; border:1px solid var(--kp-border); border-radius:999px; background:color-mix(in srgb,var(--kp-bg) 70%,transparent); white-space:nowrap; }
.kp-ai-dot { width:7px; height:7px; border-radius:50%; background:var(--kp-green); box-shadow:0 0 0 3px color-mix(in srgb,var(--kp-green) 16%,transparent); }
.kp-main { flex:1; min-height:0; overflow:auto; padding:26px 30px 48px; }
.kp-wrap { max-width:1220px; margin:0 auto; }
.kp-main-reader { padding:0; overflow:hidden; }
.kp-title-row { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; margin-bottom:20px; flex-wrap:wrap; }
.kp-page-title { font-size:25px; font-weight:760; letter-spacing:-.5px; margin:0; line-height:1.25; }
.kp-page-sub { color:var(--kp-text2); margin:6px 0 0; font-size:13.5px; }
.kp-section-title { font-size:15px; font-weight:700; margin:0; display:flex; align-items:center; gap:8px; }
.kp-muted { color:var(--kp-text2); }
.kp-dim { color:var(--kp-text3); font-size:12px; }
.kp-row { display:flex; align-items:center; gap:10px; }
.kp-between { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.kp-wrapflex { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.kp-btn { border:1px solid var(--kp-border2); background:var(--kp-bg); color:var(--kp-text); border-radius:11px; padding:8px 14px; font-size:13px; font-weight:600; display:inline-flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; transition:all .15s ease; white-space:nowrap; }
.kp-btn:hover:not(:disabled) { border-color:color-mix(in srgb,var(--kp-accent) 45%,var(--kp-border)); background:color-mix(in srgb,var(--kp-accent) 5%,var(--kp-bg)); }
.kp-btn:disabled { opacity:.48; cursor:not-allowed; }
.kp-btn.primary { background:linear-gradient(135deg,var(--kp-accent),#5c5af0); border-color:transparent; color:#fff; box-shadow:0 5px 14px color-mix(in srgb,var(--kp-accent) 25%,transparent); }
.kp-btn.primary:hover:not(:disabled) { filter:brightness(1.06); background:linear-gradient(135deg,var(--kp-accent),#5c5af0); transform:translateY(-1px); }
.kp-btn.soft { background:color-mix(in srgb,var(--kp-accent) 9%,var(--kp-bg)); border-color:color-mix(in srgb,var(--kp-accent) 18%,transparent); color:var(--kp-accent); }
.kp-btn.danger { color:var(--kp-red); border-color:color-mix(in srgb,var(--kp-red) 24%,var(--kp-border)); background:color-mix(in srgb,var(--kp-red) 4%,var(--kp-bg)); }
.kp-btn.sm { padding:5px 10px; font-size:12px; border-radius:9px; }
.kp-btn.lg { padding:11px 20px; font-size:14px; border-radius:13px; }
.kp-iconbtn { width:32px; height:32px; border:0; border-radius:9px; background:transparent; display:inline-grid; place-items:center; cursor:pointer; color:var(--kp-text2); flex:0 0 auto; transition:all .15s ease; }
.kp-iconbtn:hover { background:var(--kp-layer2); color:var(--kp-text); }
.kp-iconbtn.danger:hover { background:color-mix(in srgb,var(--kp-red) 10%,transparent); color:var(--kp-red); }
.kp-input,.kp-select,.kp-textarea { width:100%; border:1px solid var(--kp-border2); border-radius:11px; background:var(--kp-bg); color:var(--kp-text); padding:9px 12px; outline:none; transition:border-color .15s,box-shadow .15s; }
.kp-input:focus,.kp-select:focus,.kp-textarea:focus { border-color:var(--kp-accent); box-shadow:0 0 0 3px color-mix(in srgb,var(--kp-accent) 12%,transparent); }
.kp-textarea { resize:vertical; min-height:86px; line-height:1.65; }
.kp-label { display:block; font-size:12px; color:var(--kp-text2); font-weight:650; margin-bottom:6px; }
.kp-field { margin-bottom:14px; }
.kp-chip { display:inline-flex; align-items:center; gap:4px; border:0; border-radius:999px; padding:3px 9px; font-size:11.5px; font-weight:600; background:var(--kp-layer2); color:var(--kp-text2); white-space:nowrap; }
.kp-chip.accent { background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); }
.kp-chip.green { background:color-mix(in srgb,var(--kp-green) 12%,transparent); color:var(--kp-green); }
.kp-chip.red { background:color-mix(in srgb,var(--kp-red) 11%,transparent); color:var(--kp-red); }
.kp-chip.amber { background:color-mix(in srgb,var(--kp-amber) 14%,transparent); color:var(--kp-amber); }
.kp-chip.outline { background:transparent; border:1px solid var(--kp-border); }
.kp-card { background:var(--kp-bg); border:1px solid var(--kp-border); border-radius:18px; box-shadow:0 1px 2px rgba(25,40,80,.02); }
.kp-card-pad { padding:20px; }
.kp-hovercard { transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease; }
.kp-hovercard:hover { transform:translateY(-2px); border-color:color-mix(in srgb,var(--kp-accent) 28%,var(--kp-border)); box-shadow:var(--kp-shadow); }
.kp-loading { height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px; color:var(--kp-text2); }
.kp-spinner { width:22px; height:22px; border:2.5px solid var(--kp-border2); border-top-color:var(--kp-accent); border-radius:50%; animation:kp-spin .8s linear infinite; }
.kp-spinner.white { border-color:rgba(255,255,255,.35); border-top-color:#fff; }
.kp-spinner.sm { width:15px; height:15px; border-width:2px; }
@keyframes kp-spin { to { transform:rotate(360deg); } }
@keyframes kp-fade { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
@keyframes kp-pop { from { opacity:0; transform:scale(.97) translateY(5px); } to { opacity:1; transform:scale(1) translateY(0); } }
.kp-anim { animation:kp-fade .22s ease both; }

/* Today */
.kp-hero { position:relative; overflow:hidden; border-radius:23px; padding:27px 30px; color:#fff; background:linear-gradient(125deg,#3d50e7 0%,#5865f2 45%,#7c5fe8 100%); box-shadow:0 18px 38px -18px rgba(63,76,214,.55); display:flex; align-items:center; gap:26px; min-height:190px; }
.kp-hero:before { content:""; position:absolute; right:-70px; top:-120px; width:360px; height:360px; border-radius:50%; background:radial-gradient(circle,rgba(255,255,255,.19),rgba(255,255,255,0) 68%); pointer-events:none; }
.kp-hero:after { content:""; position:absolute; right:180px; bottom:-150px; width:290px; height:290px; border-radius:50%; background:radial-gradient(circle,rgba(144,227,255,.16),rgba(255,255,255,0) 68%); pointer-events:none; }
.kp-hero-main { position:relative; z-index:1; flex:1; min-width:0; }
.kp-hero-kicker { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; letter-spacing:.5px; padding:5px 10px; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.16); border-radius:999px; backdrop-filter:blur(4px); }
.kp-hero-title { margin:15px 0 7px; font-size:27px; line-height:1.35; font-weight:740; letter-spacing:-.3px; }
.kp-hero-sub { color:rgba(255,255,255,.82); font-size:13.5px; max-width:640px; margin:0 0 20px; }
.kp-hero-btn { background:#fff; color:#3f4fdf !important; border:0; box-shadow:0 5px 16px rgba(20,25,90,.18); }
.kp-hero-btn:hover { transform:translateY(-1px); background:#fff !important; filter:none !important; }
.kp-hero-orb { position:relative; z-index:1; width:168px; height:168px; flex:0 0 auto; display:grid; place-items:center; border-radius:50%; background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.24),rgba(255,255,255,.06) 55%,rgba(255,255,255,.02)); border:1px solid rgba(255,255,255,.16); box-shadow:inset 0 0 0 14px rgba(255,255,255,.04); }
.kp-hero-orb-inner { width:108px; height:108px; border-radius:34px; background:linear-gradient(145deg,rgba(255,255,255,.25),rgba(255,255,255,.08)); display:flex; flex-direction:column; align-items:center; justify-content:center; border:1px solid rgba(255,255,255,.2); transform:rotate(-6deg); }
.kp-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-top:16px; }
.kp-stat { padding:16px 18px; display:flex; align-items:center; gap:13px; }
.kp-stat-icon { width:40px; height:40px; display:grid; place-items:center; border-radius:13px; background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); flex:0 0 auto; }
.kp-stat-icon.green { background:color-mix(in srgb,var(--kp-green) 11%,transparent); color:var(--kp-green); }
.kp-stat-icon.amber { background:color-mix(in srgb,var(--kp-amber) 14%,transparent); color:var(--kp-amber); }
.kp-stat-icon.purple { background:color-mix(in srgb,var(--kp-accent2) 11%,transparent); color:var(--kp-accent2); }
.kp-stat-num { font-size:22px; font-weight:760; line-height:1.15; letter-spacing:-.4px; }
.kp-stat-label { font-size:11.5px; color:var(--kp-text3); margin-top:2px; }
.kp-today-grid { display:grid; grid-template-columns:1.3fr .8fr; gap:18px; margin-top:18px; align-items:start; }
.kp-list { display:flex; flex-direction:column; gap:4px; margin-top:12px; }
.kp-task-row { display:flex; align-items:flex-start; gap:11px; padding:10px 8px; border-radius:12px; transition:background .15s; }
.kp-task-row:hover { background:var(--kp-layer); }
.kp-check { width:20px; height:20px; border-radius:7px; border:1.7px solid var(--kp-border2); background:var(--kp-bg); display:grid; place-items:center; cursor:pointer; flex:0 0 auto; margin-top:1px; color:transparent; padding:0; transition:all .15s; }
.kp-check:hover { border-color:var(--kp-accent); }
.kp-check.done { background:var(--kp-green); border-color:var(--kp-green); color:#fff; }
.kp-task-title { font-size:13.5px; font-weight:600; }
.kp-task-title.done { color:var(--kp-text3); text-decoration:line-through; }
.kp-task-meta { font-size:11.5px; color:var(--kp-text3); margin-top:2px; display:flex; flex-wrap:wrap; gap:4px 9px; align-items:center; }
.kp-empty { text-align:center; padding:26px 16px; color:var(--kp-text2); }
.kp-empty-icon { width:52px; height:52px; margin:0 auto 10px; border-radius:17px; background:var(--kp-layer2); display:grid; place-items:center; color:var(--kp-text3); }
.kp-empty-title { font-weight:650; font-size:13.5px; color:var(--kp-text); margin-bottom:4px; }
.kp-empty-desc { font-size:12.5px; color:var(--kp-text3); max-width:330px; margin:0 auto 12px; }
.kp-week { display:flex; align-items:flex-end; gap:8px; height:112px; margin-top:16px; padding:0 2px; }
.kp-week-col { flex:1; display:flex; flex-direction:column; align-items:center; gap:5px; height:100%; justify-content:flex-end; }
.kp-week-track { width:100%; max-width:26px; flex:1; display:flex; align-items:flex-end; background:var(--kp-layer); border-radius:8px; overflow:hidden; }
.kp-week-bar { width:100%; min-height:5px; background:linear-gradient(180deg,#7c8bff,var(--kp-accent)); border-radius:8px; transition:height .4s ease; }
.kp-week-day { font-size:10.5px; color:var(--kp-text3); white-space:nowrap; }
.kp-recent-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-top:12px; }
.kp-mini-doc { padding:15px; cursor:pointer; display:flex; flex-direction:column; gap:8px; min-width:0; }
.kp-doc-type { width:34px; height:34px; border-radius:11px; display:grid; place-items:center; background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); flex:0 0 auto; }
.kp-doc-type.file { background:color-mix(in srgb,var(--kp-amber) 14%,transparent); color:var(--kp-amber); }
.kp-doc-type.text { background:color-mix(in srgb,var(--kp-green) 11%,transparent); color:var(--kp-green); }
.kp-ellipsis { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.kp-line2 { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }

/* Library */
.kp-toolbar { display:flex; align-items:center; gap:10px; margin-bottom:18px; flex-wrap:wrap; }
.kp-search { position:relative; flex:1; min-width:210px; max-width:400px; }
.kp-search .kp-input { padding-left:35px; background:var(--kp-bg); }
.kp-search-icon { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:var(--kp-text3); pointer-events:none; }
.kp-doc-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:16px; }
.kp-doc-card { padding:18px; display:flex; flex-direction:column; gap:10px; cursor:pointer; min-height:205px; }
.kp-doc-delete { width:28px; height:28px; margin:-4px -5px -4px 0; color:var(--kp-text3); }
.kp-doc-delete:hover:not(:disabled) { color:var(--kp-red); background:color-mix(in srgb,var(--kp-red) 10%,transparent); }
.kp-doc-title { font-size:15px; font-weight:680; line-height:1.45; margin:0; }
.kp-doc-summary { font-size:12.5px; color:var(--kp-text2); line-height:1.65; flex:1; }
.kp-doc-foot { display:flex; align-items:center; justify-content:space-between; gap:8px; color:var(--kp-text3); font-size:11.5px; }
.kp-filter { border:1px solid var(--kp-border); background:var(--kp-bg); color:var(--kp-text2); padding:5px 11px; border-radius:999px; font-size:12px; cursor:pointer; white-space:nowrap; }
.kp-filter.active { background:var(--kp-accent); border-color:var(--kp-accent); color:#fff; font-weight:600; }
.kp-seg { display:inline-flex; background:var(--kp-layer2); padding:3px; border-radius:10px; gap:2px; }
.kp-seg button { border:0; background:transparent; color:var(--kp-text2); padding:5px 11px; border-radius:8px; cursor:pointer; font-size:12px; font-weight:600; display:flex; align-items:center; gap:5px; }
.kp-seg button.active { background:var(--kp-bg); color:var(--kp-accent); box-shadow:0 1px 4px rgba(20,30,80,.1); }

/* Modal & toast */
.kp-overlay { position:fixed; inset:0; z-index:1300; background:rgba(20,26,48,.38); backdrop-filter:blur(3px); display:flex; align-items:center; justify-content:center; padding:24px; animation:kp-fade .15s ease; }
.kp-modal { width:min(560px,100%); max-height:min(84vh,760px); background:var(--kp-bg); border:1px solid var(--kp-border); border-radius:22px; box-shadow:0 28px 80px rgba(15,22,55,.28); display:flex; flex-direction:column; overflow:hidden; animation:kp-pop .2s ease; }
.kp-modal.wide { width:min(760px,100%); }
.kp-modal.narrow { width:min(440px,100%); }
.kp-modal-head { padding:20px 22px 14px; display:flex; align-items:flex-start; justify-content:space-between; gap:14px; flex:0 0 auto; }
.kp-modal-title { font-size:18px; font-weight:730; margin:0; line-height:1.35; }
.kp-modal-sub { margin:5px 0 0; color:var(--kp-text2); font-size:12.5px; line-height:1.6; }
.kp-modal-body { padding:2px 22px 20px; overflow:auto; min-height:0; }
.kp-modal-foot { padding:14px 22px 18px; border-top:1px solid var(--kp-border); display:flex; justify-content:flex-end; gap:9px; flex:0 0 auto; background:var(--kp-bg); }
.kp-tabsline { display:flex; border-bottom:1px solid var(--kp-border); gap:22px; margin-bottom:17px; }
.kp-tabsline button { border:0; background:transparent; padding:0 2px 10px; margin-bottom:-1px; font-size:13.5px; font-weight:650; color:var(--kp-text2); cursor:pointer; border-bottom:2px solid transparent; display:flex; gap:6px; align-items:center; }
.kp-tabsline button.active { color:var(--kp-accent); border-bottom-color:var(--kp-accent); }
.kp-toast { position:absolute; left:50%; bottom:24px; transform:translateX(-50%); z-index:1800; display:flex; align-items:center; gap:10px; background:#202638; color:#fff; padding:10px 13px 10px 15px; border-radius:13px; box-shadow:0 12px 32px rgba(10,15,40,.3); font-size:13px; max-width:min(620px,calc(100% - 40px)); animation:kp-pop .2s ease; }
.kp-toast.error { background:#7a2732; }
.kp-toast.success { background:#1c5e48; }
.kp-toast button { border:0; background:rgba(255,255,255,.16); color:#fff; border-radius:7px; padding:3px 8px; cursor:pointer; font-weight:650; font-size:12px; }

/* Reader */
.kp-reader { height:100%; display:flex; flex-direction:column; min-height:0; }
.kp-reader-top { flex:0 0 auto; padding:13px 24px; border-bottom:1px solid var(--kp-border); display:flex; align-items:center; gap:12px; background:color-mix(in srgb,var(--kp-bg) 92%,transparent); }
.kp-reader-heading { min-width:0; flex:1; }
.kp-reader-title { font-size:15.5px; font-weight:690; margin:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.kp-reader-sub { color:var(--kp-text3); font-size:11.5px; margin-top:2px; display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.kp-reader-body { flex:1; min-height:0; display:flex; }
.kp-reader-scroll { flex:1; min-width:0; overflow:auto; padding:30px 38px 90px; position:relative; }
.kp-article { max-width:780px; margin:0 auto; }
.kp-article-title { font-size:31px; line-height:1.35; font-weight:750; letter-spacing:-.5px; margin:0 0 12px; }
.kp-article-meta { display:flex; gap:9px; flex-wrap:wrap; align-items:center; margin-bottom:20px; color:var(--kp-text3); font-size:12px; }
.kp-ai-summary { border:1px solid color-mix(in srgb,var(--kp-accent) 18%,var(--kp-border)); background:linear-gradient(135deg,color-mix(in srgb,var(--kp-accent) 6%,var(--kp-bg)),color-mix(in srgb,var(--kp-accent2) 4%,var(--kp-bg))); border-radius:16px; padding:16px 18px; margin-bottom:24px; }
.kp-ai-summary-head { display:flex; align-items:center; gap:7px; font-size:12px; color:var(--kp-accent); font-weight:700; margin-bottom:5px; }
.kp-ai-summary p { margin:0; font-size:13.5px; line-height:1.75; color:var(--kp-text); }
.kp-concepts { display:flex; gap:6px; flex-wrap:wrap; margin-top:10px; }
.kp-article-content { font-size:16px; line-height:1.95; color:var(--kp-text); word-break:break-word; }
.kp-article-content h2 { font-size:22px; line-height:1.45; margin:30px 0 10px; font-weight:730; letter-spacing:-.2px; }
.kp-article-content h3 { font-size:18px; line-height:1.5; margin:24px 0 8px; font-weight:680; }
.kp-article-content p { margin:0 0 15px; }
.kp-article-content .kp-li { position:relative; padding-left:19px; margin:0 0 9px; }
.kp-article-content .kp-li:before { content:""; position:absolute; left:2px; top:.72em; width:6px; height:6px; border-radius:50%; background:var(--kp-accent); opacity:.65; }
.kp-article-content .kp-quote { border-left:3px solid color-mix(in srgb,var(--kp-accent) 45%,var(--kp-border)); padding:8px 14px; margin:14px 0; background:var(--kp-layer); border-radius:0 10px 10px 0; color:var(--kp-text2); font-size:15px; }
.kp-article-content .kp-code { font-family:var(--ds-font-family-code,Consolas,monospace); white-space:pre-wrap; background:var(--kp-layer); border:1px solid var(--kp-border); border-radius:10px; padding:12px 14px; font-size:13px; line-height:1.65; margin:12px 0; overflow-x:auto; }
.kp-article-content > .kp-block { margin:0 0 15px; }
.kp-math-block { display:block; overflow-x:auto; overflow-y:hidden; padding:4px 0; }
.kp-math-block .katex-display { margin:0; }
.kp-math-display { overflow-x:auto; overflow-y:hidden; padding:14px 16px; margin:8px 0 18px; border-radius:13px; border:1px solid var(--kp-border); background:var(--kp-layer); }
.kp-math-display .katex-display { margin:0; }
.kp-math-inline .katex { font-size:1.05em; }
.kp-article-figure { margin:20px 0 22px; padding:12px; border-radius:15px; border:1px solid var(--kp-border); background:var(--kp-layer); }
.kp-article-figure img { display:block; max-width:100%; height:auto; max-height:620px; margin:0 auto; border-radius:9px; background:#fff; object-fit:contain; }
.kp-article-figure figcaption { display:flex; align-items:flex-start; gap:6px; margin-top:10px; color:var(--kp-text2); font-size:12.5px; line-height:1.65; }
.kp-article-figure figcaption svg { flex:0 0 auto; margin-top:2px; }
.kp-derived { padding-left:13px; border-left:2px solid color-mix(in srgb,var(--kp-accent) 38%,var(--kp-border)); }
.kp-ai-origin { display:inline-flex; align-items:center; gap:4px; margin:0 0 5px; padding:2px 7px; border-radius:999px; color:var(--kp-accent); background:color-mix(in srgb,var(--kp-accent) 9%,transparent); font-size:10.5px; font-weight:650; line-height:1.6; letter-spacing:.1px; }
.kp-extraction-meta { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:-10px 0 20px; }
.kp-deep-warn { width:100%; margin-top:4px; padding:8px 10px; border-radius:9px; font-size:12px; line-height:1.65; color:var(--kp-text2); background:color-mix(in srgb,var(--kp-amber) 10%,var(--kp-bg)); border:1px solid color-mix(in srgb,var(--kp-amber) 24%,var(--kp-border)); }
.kp-reader-side { width:320px; flex:0 0 auto; border-left:1px solid var(--kp-border); background:var(--kp-layer); display:flex; flex-direction:column; min-height:0; }
.kp-side-tabs { padding:0 15px; display:flex; gap:18px; border-bottom:1px solid var(--kp-border); flex:0 0 auto; }
.kp-side-tabs button { border:0; background:transparent; padding:13px 2px 11px; color:var(--kp-text2); font-size:12.5px; font-weight:650; border-bottom:2px solid transparent; cursor:pointer; display:flex; gap:5px; align-items:center; }
.kp-side-tabs button.active { color:var(--kp-accent); border-bottom-color:var(--kp-accent); }
.kp-side-body { padding:15px; overflow:auto; flex:1; min-height:0; }
.kp-note-card { background:var(--kp-bg); border:1px solid var(--kp-border); border-radius:13px; padding:12px; margin-bottom:10px; }
.kp-note-quote { font-size:11.5px; color:var(--kp-text2); border-left:2px solid color-mix(in srgb,var(--kp-accent) 40%,var(--kp-border)); padding-left:8px; margin-bottom:7px; line-height:1.55; }
.kp-note-text { font-size:12.8px; line-height:1.7; white-space:pre-wrap; word-break:break-word; }
.kp-note-foot { display:flex; justify-content:space-between; align-items:center; color:var(--kp-text3); font-size:10.5px; margin-top:8px; }
.kp-side-empty { text-align:center; padding:28px 10px; color:var(--kp-text3); font-size:12.5px; line-height:1.7; }
.kp-sel-pop { position:fixed; z-index:1600; width:min(410px,calc(100vw - 22px)); background:var(--kp-bg); border:1px solid color-mix(in srgb,var(--kp-accent) 22%,var(--kp-border)); border-radius:18px; box-shadow:0 18px 56px rgba(18,26,64,.26); overflow:hidden; animation:kp-pop .16s ease; }
.kp-sel-quote { padding:9px 13px; background:var(--kp-layer); border-bottom:1px solid var(--kp-border); color:var(--kp-text2); font-size:11.5px; line-height:1.55; max-height:66px; overflow:hidden; border-left:3px solid var(--kp-accent); display:flex; gap:8px; align-items:flex-start; }
.kp-sel-actions { display:flex; gap:5px; flex-wrap:wrap; padding:9px 12px 5px; }
.kp-chipbtn { border:1px solid var(--kp-border); background:var(--kp-bg); color:var(--kp-text2); border-radius:8px; padding:4px 8px; font-size:11.5px; cursor:pointer; display:inline-flex; gap:4px; align-items:center; }
.kp-chipbtn:hover { border-color:color-mix(in srgb,var(--kp-accent) 40%,var(--kp-border)); color:var(--kp-accent); }
.kp-sel-inputrow { display:flex; gap:7px; padding:7px 12px 11px; align-items:flex-end; }
.kp-sel-inputrow .kp-input { font-size:12.5px; padding:8px 10px; border-radius:10px; }
.kp-sel-answer { padding:4px 14px 12px; max-height:330px; overflow:auto; border-top:1px solid var(--kp-border); margin-top:4px; padding-top:11px; font-size:13.3px; line-height:1.8; }
.kp-sel-answer-foot { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 13px; border-top:1px solid var(--kp-border); background:var(--kp-layer); font-size:10.5px; color:var(--kp-text3); }
.kp-md { word-break:break-word; }
.kp-md p { margin:0 0 9px; }
.kp-md h3 { font-size:15px; margin:12px 0 6px; }
.kp-md ul,.kp-md ol { margin:4px 0 9px; padding-left:20px; }
.kp-md li { margin:3px 0; }
.kp-md code { background:var(--kp-layer2); border-radius:5px; padding:1px 5px; font-size:.9em; }
.kp-md pre { background:var(--kp-layer); border:1px solid var(--kp-border); border-radius:9px; padding:10px; overflow:auto; white-space:pre-wrap; font-size:12px; }
.kp-md blockquote { margin:7px 0; padding:4px 10px; border-left:2px solid var(--kp-accent); color:var(--kp-text2); }
.kp-pulse { display:inline-block; width:6px; height:14px; background:var(--kp-accent); border-radius:1px; vertical-align:-2px; margin-left:2px; animation:kp-blink .9s infinite; }
@keyframes kp-blink { 50% { opacity:0; } }

/* Import */
.kp-drop { border:1.5px dashed var(--kp-border2); border-radius:16px; padding:32px 20px; text-align:center; background:var(--kp-layer); cursor:pointer; transition:all .18s; }
.kp-drop:hover,.kp-drop.over { border-color:var(--kp-accent); background:color-mix(in srgb,var(--kp-accent) 6%,var(--kp-bg)); }
.kp-drop-icon { width:50px; height:50px; display:grid; place-items:center; margin:0 auto 9px; border-radius:15px; background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); }
.kp-format-note { font-size:11.5px; color:var(--kp-text3); margin-top:10px; line-height:1.7; }
.kp-alert { border-radius:11px; padding:10px 12px; font-size:12.5px; line-height:1.6; margin-bottom:13px; background:color-mix(in srgb,var(--kp-amber) 10%,transparent); color:color-mix(in srgb,var(--kp-amber) 75%,var(--kp-text)); border:1px solid color-mix(in srgb,var(--kp-amber) 20%,transparent); }
.kp-errorbox { border-radius:11px; padding:10px 12px; font-size:12.5px; line-height:1.6; margin:10px 0; background:color-mix(in srgb,var(--kp-red) 8%,var(--kp-bg)); color:var(--kp-red); border:1px solid color-mix(in srgb,var(--kp-red) 18%,transparent); }

/* Calendar */
.kp-cal-layout { display:grid; grid-template-columns:minmax(0,1fr) 286px; gap:17px; align-items:start; }
.kp-cal-card { padding:15px; overflow:hidden; }
.kp-cal-top { display:flex; align-items:center; gap:8px; margin-bottom:12px; }
.kp-cal-month { font-size:19px; font-weight:720; margin-right:4px; }
.kp-cal-week { display:grid; grid-template-columns:repeat(7,1fr); border-bottom:1px solid var(--kp-border); padding-bottom:7px; }
.kp-cal-week span { text-align:center; font-size:11.5px; color:var(--kp-text3); font-weight:600; }
.kp-cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:2px; margin-top:4px; }
.kp-cal-cell { min-height:104px; border-radius:11px; padding:6px 5px; cursor:pointer; transition:background .13s,border-color .13s; border:1.5px solid transparent; overflow:hidden; }
.kp-cal-cell:hover { background:var(--kp-layer); }
.kp-cal-cell.other { opacity:.38; }
.kp-cal-cell.selected { background:color-mix(in srgb,var(--kp-accent) 5%,var(--kp-bg)); border-color:color-mix(in srgb,var(--kp-accent) 35%,var(--kp-border)); }
.kp-cal-cell.drag { background:color-mix(in srgb,var(--kp-accent) 12%,var(--kp-bg)); border-color:var(--kp-accent); }
.kp-cal-date { width:24px; height:24px; display:grid; place-items:center; border-radius:8px; font-size:12px; font-weight:650; margin-bottom:3px; color:var(--kp-text2); }
.kp-cal-cell.today .kp-cal-date { background:var(--kp-accent); color:#fff; box-shadow:0 3px 8px color-mix(in srgb,var(--kp-accent) 28%,transparent); }
.kp-cal-task { font-size:10.5px; line-height:1.3; padding:3px 5px; margin-bottom:2px; border-radius:5px; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; cursor:grab; font-weight:560; border-left:2.5px solid transparent; }
.kp-cal-task.read { background:color-mix(in srgb,#4f6df5 11%,transparent); color:#3c55ce; border-left-color:#4f6df5; }
.kp-cal-task.review { background:color-mix(in srgb,#18a36b 12%,transparent); color:#137e53; border-left-color:#18a36b; }
.kp-cal-task.practice { background:color-mix(in srgb,#8c5cf5 12%,transparent); color:#6e43d0; border-left-color:#8c5cf5; }
.kp-cal-task.other { background:color-mix(in srgb,#e59a16 15%,transparent); color:#a3680b; border-left-color:#e59a16; }
.kp-cal-task.done { opacity:.48; text-decoration:line-through; }
.kp-cal-task.overdue { outline:1px dashed color-mix(in srgb,var(--kp-red) 55%,transparent); }
.kp-cal-more { font-size:10px; color:var(--kp-text3); padding-left:3px; }
.kp-day-panel { padding:18px; position:sticky; top:0; }
.kp-day-panel-date { font-size:17px; font-weight:720; margin:0; }
.kp-day-panel-sub { font-size:11.5px; color:var(--kp-text3); margin-top:4px; }
.kp-day-task { display:flex; align-items:flex-start; gap:8px; padding:10px 0; border-bottom:1px solid var(--kp-border); }
.kp-day-task:last-child { border-bottom:0; }
.kp-kind-dot { width:8px; height:8px; border-radius:3px; flex:0 0 auto; margin-top:5px; background:#4f6df5; }
.kp-kind-dot.review { background:#18a36b; } .kp-kind-dot.practice { background:#8c5cf5; } .kp-kind-dot.other { background:#e59a16; }
.kp-plan-item { display:flex; gap:10px; padding:11px 0; border-bottom:1px solid var(--kp-border); align-items:flex-start; }
.kp-plan-item:last-child { border-bottom:0; }
.kp-plan-day { margin:15px 0 2px; padding:10px 12px; border:1px solid var(--kp-border); border-radius:12px; background:var(--kp-layer); }
.kp-plan-date { display:flex; align-items:center; gap:8px; font-size:12.5px; color:var(--kp-text2); margin-bottom:2px; }
.kp-plan-date strong { color:var(--kp-accent); font-weight:720; }
.kp-plan-time { font-size:12px; color:var(--kp-text2); font-variant-numeric:tabular-nums; font-weight:600; min-width:44px; padding-top:1px; }
.kp-plan-preview { margin-top:2px; }
.kp-plan-coach { padding:13px 15px; border-radius:13px; background:linear-gradient(135deg,color-mix(in srgb,var(--kp-accent) 9%,var(--kp-bg)),color-mix(in srgb,var(--kp-accent2) 6%,var(--kp-bg))); font-size:13px; line-height:1.7; margin-bottom:4px; }
.kp-ai-badge { display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:700; color:var(--kp-accent); }
.kp-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:start; }
.kp-note-composer { display:block; font-size:13px !important; }
@media (max-width:600px) { .kp-form-grid { grid-template-columns:1fr !important; } }
.kp-coach { background:linear-gradient(135deg,color-mix(in srgb,var(--kp-accent) 9%,var(--kp-bg)),color-mix(in srgb,var(--kp-accent2) 6%,var(--kp-bg))); border-radius:13px; padding:12px 14px; font-size:13px; line-height:1.65; margin-bottom:8px; color:var(--kp-text); }

/* Practice */
.kp-practice-grid { display:grid; grid-template-columns:1.15fr .85fr; gap:17px; align-items:start; }
.kp-action-card { padding:20px; }
.kp-action-icon { width:40px; height:40px; display:grid; place-items:center; border-radius:13px; margin-bottom:11px; background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); }
.kp-action-icon.green { background:color-mix(in srgb,var(--kp-green) 12%,transparent); color:var(--kp-green); }
.kp-action-icon.purple { background:color-mix(in srgb,var(--kp-accent2) 11%,transparent); color:var(--kp-accent2); }
.kp-action-icon.amber { background:color-mix(in srgb,var(--kp-amber) 14%,transparent); color:var(--kp-amber); }
.kp-action-title { font-size:16px; font-weight:700; margin:0 0 4px; }
.kp-action-desc { font-size:12.5px; color:var(--kp-text2); line-height:1.7; margin:0 0 14px; }
.kp-formrow { display:flex; gap:9px; flex-wrap:wrap; align-items:flex-end; }
.kp-formrow > div { flex:1; min-width:120px; }
.kp-history-row { display:flex; align-items:center; gap:11px; padding:10px 2px; border-bottom:1px solid var(--kp-border); cursor:pointer; }
.kp-history-row:last-child { border-bottom:0; }
.kp-scoreball { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; font-size:12px; font-weight:730; flex:0 0 auto; background:color-mix(in srgb,var(--kp-green) 12%,transparent); color:var(--kp-green); }
.kp-scoreball.mid { background:color-mix(in srgb,var(--kp-amber) 15%,transparent); color:var(--kp-amber); }
.kp-scoreball.low { background:color-mix(in srgb,var(--kp-red) 10%,transparent); color:var(--kp-red); }
.kp-quiz-shell { max-width:800px; margin:0 auto; padding-top:4px; }
.kp-quiz-top { display:flex; align-items:center; gap:12px; margin-bottom:17px; }
.kp-progress { height:6px; background:var(--kp-layer2); border-radius:99px; flex:1; overflow:hidden; }
.kp-progress > div { height:100%; background:linear-gradient(90deg,var(--kp-accent),var(--kp-accent2)); border-radius:99px; transition:width .25s ease; }
.kp-question-card { padding:25px 27px; }
.kp-question-text { font-size:19px; font-weight:680; line-height:1.6; margin:12px 0 18px; white-space:pre-wrap; }
.kp-option { width:100%; text-align:left; border:1.5px solid var(--kp-border); background:var(--kp-bg); border-radius:12px; padding:11px 13px; display:flex; gap:10px; align-items:flex-start; cursor:pointer; margin-bottom:8px; transition:all .14s; line-height:1.6; font-size:14px; }
.kp-option:hover { border-color:color-mix(in srgb,var(--kp-accent) 45%,var(--kp-border)); background:color-mix(in srgb,var(--kp-accent) 3%,var(--kp-bg)); }
.kp-option.selected { border-color:var(--kp-accent); background:color-mix(in srgb,var(--kp-accent) 7%,var(--kp-bg)); }
.kp-option.correct { border-color:var(--kp-green); background:color-mix(in srgb,var(--kp-green) 8%,var(--kp-bg)); }
.kp-option.wrong { border-color:var(--kp-red); background:color-mix(in srgb,var(--kp-red) 7%,var(--kp-bg)); }
.kp-option-key { width:24px; height:24px; border-radius:8px; background:var(--kp-layer2); display:grid; place-items:center; font-size:12px; font-weight:700; flex:0 0 auto; color:var(--kp-text2); }
.kp-option.selected .kp-option-key { background:var(--kp-accent); color:#fff; }
.kp-option.correct .kp-option-key { background:var(--kp-green); color:#fff; }
.kp-option.wrong .kp-option-key { background:var(--kp-red); color:#fff; }
.kp-feedback { border-radius:13px; padding:13px 15px; margin-top:14px; font-size:13px; line-height:1.75; background:color-mix(in srgb,var(--kp-green) 7%,var(--kp-bg)); border:1px solid color-mix(in srgb,var(--kp-green) 18%,transparent); }
.kp-feedback.bad { background:color-mix(in srgb,var(--kp-red) 6%,var(--kp-bg)); border-color:color-mix(in srgb,var(--kp-red) 17%,transparent); }
.kp-feedback-title { font-weight:700; display:flex; align-items:center; gap:6px; margin-bottom:4px; }
.kp-result { max-width:820px; margin:0 auto; }
.kp-result-hero { text-align:center; padding:26px 20px 22px; }
.kp-ring { width:128px; height:128px; margin:0 auto 12px; position:relative; }
.kp-ring svg { transform:rotate(-90deg); }
.kp-ring-label { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.kp-ring-num { font-size:32px; font-weight:760; line-height:1; letter-spacing:-1px; }
.kp-result-item { padding:15px 17px; border:1px solid var(--kp-border); border-radius:14px; margin-bottom:10px; background:var(--kp-bg); }
.kp-flashcard { max-width:710px; margin:0 auto; }
.kp-flash-card { min-height:310px; padding:30px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:15px; cursor:pointer; background:linear-gradient(160deg,var(--kp-bg),color-mix(in srgb,var(--kp-accent) 4%,var(--kp-bg))); }
.kp-flash-label { font-size:11.5px; letter-spacing:1px; color:var(--kp-text3); font-weight:650; text-transform:uppercase; }
.kp-flash-front { font-size:21px; font-weight:680; line-height:1.6; white-space:pre-wrap; }
.kp-flash-back { font-size:15px; line-height:1.8; color:var(--kp-text); white-space:pre-wrap; border-top:1px solid var(--kp-border); padding-top:15px; width:100%; text-align:left; }
.kp-grade-row { display:grid; grid-template-columns:repeat(4,1fr); gap:9px; margin-top:16px; }
.kp-grade { border:1px solid var(--kp-border); border-radius:12px; background:var(--kp-bg); padding:10px 6px; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:3px; font-size:12.5px; font-weight:650; transition:all .15s; }
.kp-grade:hover { transform:translateY(-1px); border-color:currentColor; }
.kp-grade.again { color:var(--kp-red); } .kp-grade.hard { color:var(--kp-amber); } .kp-grade.good { color:#248b60; } .kp-grade.easy { color:var(--kp-accent); }
.kp-grade span { font-size:10.5px; font-weight:500; opacity:.65; }

/* Graph */
.kp-graph-wrap { padding:12px; overflow:hidden; position:relative; }
.kp-graph-svg { width:100%; height:560px; display:block; }

/* AI Search */
.kp-main-search { padding:0; overflow:hidden; }
.kp-search-root { height:100%; min-height:0; display:flex; flex-direction:column; position:relative; background:radial-gradient(900px 360px at 50% -140px,color-mix(in srgb,var(--kp-accent) 5%,transparent),transparent 80%),var(--kp-bg); }
.kp-search-top { flex:0 0 auto; height:52px; display:flex; align-items:center; gap:12px; justify-content:space-between; padding:0 24px; border-bottom:1px solid var(--kp-border); background:color-mix(in srgb,var(--kp-bg) 90%,transparent); backdrop-filter:blur(10px); z-index:42; }
.kp-search-top-left { display:flex; align-items:center; gap:8px; min-width:0; font-size:13px; font-weight:660; }
.kp-search-top-icon { width:26px; height:26px; display:grid; place-items:center; border-radius:9px; color:var(--kp-accent); background:color-mix(in srgb,var(--kp-accent) 10%,transparent); }
.kp-search-top-note { font-size:11.5px; color:var(--kp-text3); font-weight:500; margin-left:3px; }
.kp-search-top-right { display:flex; align-items:center; gap:5px; flex:0 0 auto; }
.kp-search-ghostbtn { border:0; background:transparent; padding:6px 9px; border-radius:9px; color:var(--kp-text2); font-size:12px; font-weight:600; display:inline-flex; align-items:center; gap:5px; cursor:pointer; }
.kp-search-ghostbtn:hover:not(:disabled) { color:var(--kp-text); background:var(--kp-layer2); }
.kp-search-ghostbtn:disabled { opacity:.4; cursor:not-allowed; }
.kp-search-history-mask { position:absolute; inset:0; z-index:44; }
.kp-search-history { position:absolute; top:46px; right:20px; width:min(360px,calc(100% - 24px)); max-height:min(70vh,560px); overflow:auto; z-index:48; background:var(--kp-bg); border:1px solid var(--kp-border); border-radius:16px; box-shadow:0 22px 64px rgba(15,23,55,.22); padding:8px; animation:kp-pop .16s ease; }
.kp-search-history-head { display:flex; align-items:center; justify-content:space-between; padding:7px 9px 9px; font-size:12px; font-weight:680; color:var(--kp-text2); }
.kp-sh-row { display:flex; align-items:center; gap:4px; border-radius:11px; padding:3px 3px 3px 10px; margin-bottom:2px; }
.kp-sh-row:hover,.kp-sh-row.active { background:var(--kp-layer); }
.kp-sh-open { flex:1; min-width:0; text-align:left; border:0; background:transparent; padding:7px 0; cursor:pointer; }
.kp-sh-title { font-size:12.8px; font-weight:620; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.kp-sh-meta { font-size:10.8px; color:var(--kp-text3); margin-top:2px; }
.kp-search-empty { flex:1; min-height:0; overflow:auto; display:flex; flex-direction:column; align-items:center; padding:6.5vh 24px 34px; }
.kp-search-empty-orb { width:58px; height:58px; border-radius:19px; display:grid; place-items:center; color:#fff; background:linear-gradient(145deg,#6a7bff,#5360ed 47%,#7a54df); box-shadow:0 15px 34px -12px rgba(79,92,230,.55); position:relative; }
.kp-search-empty h1 { font-size:36px; line-height:1.3; letter-spacing:-1.2px; font-weight:780; margin:20px 0 8px; text-align:center; background:linear-gradient(105deg,var(--kp-text) 14%,#4356d9 55%,#7353d8 95%); -webkit-background-clip:text; background-clip:text; color:transparent; }
.kp-search-empty-sub { font-size:14px; color:var(--kp-text2); margin:0; text-align:center; max-width:610px; line-height:1.75; }
.kp-search-compose { width:min(780px,100%); margin:24px auto 0; background:var(--kp-bg); border:1px solid var(--kp-border2); border-radius:22px; padding:15px 16px 11px; box-shadow:0 18px 50px -28px rgba(48,58,155,.32),0 2px 6px rgba(20,30,80,.03); transition:border-color .15s ease,box-shadow .15s ease; }
.kp-search-compose:focus-within { border-color:color-mix(in srgb,var(--kp-accent) 52%,var(--kp-border)); box-shadow:0 20px 55px -28px rgba(48,58,155,.38),0 0 0 3px color-mix(in srgb,var(--kp-accent) 8%,transparent); }
.kp-search-compose textarea { display:block; width:100%; border:0; outline:0; resize:none; background:transparent; color:var(--kp-text); min-height:52px; max-height:170px; padding:0 2px; line-height:1.7; font-size:15.5px; }
.kp-search-compose textarea::placeholder { color:var(--kp-text3); }
.kp-search-compose-foot { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:8px; }
.kp-search-modes { display:inline-flex; align-items:center; gap:2px; padding:3px; border-radius:10px; background:var(--kp-layer2); }
.kp-search-mode { border:0; background:transparent; color:var(--kp-text2); font-size:11.5px; font-weight:620; padding:5px 9px; border-radius:8px; display:inline-flex; align-items:center; gap:4px; cursor:pointer; }
.kp-search-mode.active { background:var(--kp-bg); color:var(--kp-accent); box-shadow:0 1px 4px rgba(20,30,80,.1); }
.kp-search-mode:disabled { cursor:default; opacity:.65; }
.kp-search-send { width:38px; height:38px; border-radius:50%; display:grid; place-items:center; border:0; color:#fff; cursor:pointer; background:linear-gradient(140deg,#6678ff,#4c58e9); box-shadow:0 6px 15px color-mix(in srgb,var(--kp-accent) 28%,transparent); transition:all .15s ease; }
.kp-search-send:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.06); }
.kp-search-send:disabled { opacity:.38; cursor:not-allowed; box-shadow:none; }
.kp-search-send.stop { background:var(--kp-text); box-shadow:none; }
.kp-search-hint { margin-top:10px; font-size:11.3px; color:var(--kp-text3); text-align:center; display:flex; align-items:center; justify-content:center; gap:7px; flex-wrap:wrap; }
.kp-search-sug-title { width:min(780px,100%); margin:32px auto 0; display:flex; align-items:center; gap:7px; color:var(--kp-text3); font-size:11.5px; font-weight:650; letter-spacing:.35px; }
.kp-search-sug-title:after { content:""; height:1px; flex:1; background:var(--kp-border); margin-left:4px; }
.kp-search-sugs { width:min(780px,100%); display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; margin-top:11px; }
.kp-search-sug { text-align:left; border:1px solid var(--kp-border); background:color-mix(in srgb,var(--kp-bg) 90%,var(--kp-layer)); border-radius:15px; padding:12px 13px; display:flex; align-items:flex-start; gap:10px; cursor:pointer; transition:all .16s ease; color:var(--kp-text); }
.kp-search-sug:hover { border-color:color-mix(in srgb,var(--kp-accent) 32%,var(--kp-border)); box-shadow:var(--kp-shadow); transform:translateY(-1px); }
.kp-search-sug-icon { width:29px; height:29px; border-radius:9px; display:grid; place-items:center; flex:0 0 auto; color:var(--kp-accent); background:color-mix(in srgb,var(--kp-accent) 9%,transparent); }
.kp-search-sug-icon.purple { color:var(--kp-accent2); background:color-mix(in srgb,var(--kp-accent2) 10%,transparent); }
.kp-search-sug-icon.green { color:var(--kp-green); background:color-mix(in srgb,var(--kp-green) 10%,transparent); }
.kp-search-sug-icon.amber { color:var(--kp-amber); background:color-mix(in srgb,var(--kp-amber) 13%,transparent); }
.kp-search-sug-text { font-size:12.7px; line-height:1.62; font-weight:570; flex:1; min-width:0; }
.kp-search-sug-go { color:var(--kp-text3); margin-top:2px; opacity:.55; flex:0 0 auto; }
.kp-search-body { flex:1; min-height:0; display:flex; position:relative; }
.kp-search-chatcol { flex:1; min-width:0; display:flex; flex-direction:column; min-height:0; }
.kp-search-messages { flex:1; min-height:0; overflow:auto; padding:26px 28px 18px; }
.kp-search-thread { max-width:840px; margin:0 auto; }
.kp-search-turn { margin-bottom:25px; animation:kp-fade .2s ease both; }
.kp-search-qrow { display:flex; justify-content:flex-end; margin:0 0 16px; }
.kp-search-qbubble { max-width:84%; padding:10px 14px; border-radius:18px 18px 5px 18px; background:color-mix(in srgb,var(--kp-accent) 8%,var(--kp-layer)); border:1px solid color-mix(in srgb,var(--kp-accent) 13%,var(--kp-border)); font-size:14.3px; line-height:1.65; font-weight:560; white-space:pre-wrap; word-break:break-word; }
.kp-search-arow { display:flex; align-items:flex-start; gap:11px; }
.kp-search-avatar { width:30px; height:30px; border-radius:10px; flex:0 0 auto; display:grid; place-items:center; color:#fff; background:linear-gradient(145deg,#6678ff,#4c58e9); box-shadow:0 4px 11px color-mix(in srgb,var(--kp-accent) 22%,transparent); margin-top:1px; }
.kp-search-acontent { flex:1; min-width:0; }
.kp-search-progress { border:1px solid var(--kp-border); background:var(--kp-layer); border-radius:14px; padding:11px 13px; margin-bottom:12px; }
.kp-search-progress.collapsed { background:transparent; padding:0 1px; border:0; margin-bottom:9px; }
.kp-search-progressline { display:flex; align-items:center; gap:6px; font-size:11.5px; color:var(--kp-text3); }
.kp-search-stages { display:flex; flex-direction:column; gap:6px; margin-top:8px; }
.kp-search-stage { display:flex; align-items:center; gap:7px; font-size:12px; color:var(--kp-text3); }
.kp-search-stage.active { color:var(--kp-accent); font-weight:600; }
.kp-search-stage.done { color:var(--kp-text2); }
.kp-search-stage-dot { width:16px; height:16px; border-radius:50%; flex:0 0 auto; display:grid; place-items:center; border:1.5px solid var(--kp-border2); background:var(--kp-bg); }
.kp-search-stage.active .kp-search-stage-dot { border-color:var(--kp-accent); }
.kp-search-stage.done .kp-search-stage-dot { background:color-mix(in srgb,var(--kp-green) 13%,transparent); border-color:transparent; color:var(--kp-green); }
.kp-search-queries { margin-top:8px; display:flex; flex-wrap:wrap; gap:5px; }
.kp-search-query { font-size:10.8px; padding:2px 7px; border-radius:6px; background:var(--kp-bg); border:1px solid var(--kp-border); color:var(--kp-text3); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.kp-search-answer { font-size:14.7px; line-height:1.87; word-break:break-word; }
.kp-search-answer .kp-md p { margin-bottom:11px; }
.kp-search-answer .kp-md h3 { font-size:16px; margin:16px 0 7px; font-weight:710; }
.kp-search-answer .kp-md ul,.kp-search-answer .kp-md ol { margin:5px 0 11px; padding-left:22px; }
.kp-search-answer .kp-md li { margin:5px 0; }
.kp-search-answer .kp-md strong { font-weight:700; }
.kp-search-cite { display:inline-flex; align-items:center; justify-content:center; min-width:24px; height:19px; padding:0 5px; margin:0 2px; vertical-align:.12em; border:0; border-radius:6px; background:color-mix(in srgb,var(--kp-accent) 10%,transparent); color:var(--kp-accent); font-size:10px; font-weight:720; line-height:1; cursor:pointer; transition:all .12s; white-space:nowrap; }
.kp-search-cite:hover,.kp-search-cite.active { background:var(--kp-accent); color:#fff; }
.kp-search-error { display:flex; gap:9px; align-items:flex-start; padding:12px 14px; border-radius:12px; background:color-mix(in srgb,var(--kp-red) 7%,var(--kp-bg)); border:1px solid color-mix(in srgb,var(--kp-red) 18%,transparent); color:var(--kp-red); font-size:13px; line-height:1.65; margin-bottom:10px; }
.kp-search-sources-head { display:flex; align-items:center; gap:7px; margin:18px 0 8px; font-size:12.4px; color:var(--kp-text2); font-weight:660; }
.kp-search-sources-head .count { font-weight:500; color:var(--kp-text3); font-size:11.3px; margin-left:2px; }
.kp-search-src-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; }
.kp-search-src { text-align:left; min-width:0; display:flex; align-items:flex-start; gap:9px; padding:10px 11px; border-radius:12px; border:1px solid var(--kp-border); background:color-mix(in srgb,var(--kp-bg) 88%,var(--kp-layer)); cursor:pointer; transition:all .15s ease; color:var(--kp-text); }
.kp-search-src:hover { border-color:color-mix(in srgb,var(--kp-accent) 35%,var(--kp-border)); box-shadow:0 6px 18px -12px rgba(40,50,140,.3); }
.kp-search-src.active { border-color:color-mix(in srgb,var(--kp-accent) 55%,var(--kp-border)); background:color-mix(in srgb,var(--kp-accent) 4%,var(--kp-bg)); }
.kp-search-src-num { width:24px; height:24px; border-radius:8px; background:var(--kp-layer2); color:var(--kp-accent); font-size:10.5px; font-weight:720; display:grid; place-items:center; flex:0 0 auto; }
.kp-search-src-main { min-width:0; flex:1; }
.kp-search-src-title { font-size:12.5px; line-height:1.5; font-weight:620; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.kp-search-src-meta { display:flex; align-items:center; flex-wrap:wrap; gap:5px; color:var(--kp-text3); font-size:10.5px; margin-top:5px; }
.kp-search-kind { padding:1px 6px; border-radius:5px; font-size:9.8px; font-weight:680; background:var(--kp-layer2); color:var(--kp-text2); }
.kp-search-kind.video { background:color-mix(in srgb,var(--kp-red) 9%,transparent); color:var(--kp-red); }
.kp-search-kind.paper { background:color-mix(in srgb,var(--kp-accent2) 11%,transparent); color:var(--kp-accent2); }
.kp-search-kind.code { background:color-mix(in srgb,var(--kp-amber) 14%,transparent); color:var(--kp-amber); }
.kp-search-kind.docs { background:color-mix(in srgb,var(--kp-green) 11%,transparent); color:var(--kp-green); }
.kp-search-deliver-banner { display:flex; align-items:center; gap:10px; padding:11px 13px; background:color-mix(in srgb,var(--kp-accent) 5%,var(--kp-bg)); border:1px solid color-mix(in srgb,var(--kp-accent) 16%,var(--kp-border)); border-radius:13px; margin-top:16px; }
.kp-search-deliver-banner-icon { width:29px; height:29px; border-radius:9px; display:grid; place-items:center; background:color-mix(in srgb,var(--kp-accent) 12%,transparent); color:var(--kp-accent); flex:0 0 auto; }
.kp-search-deliver-banner-text { flex:1; min-width:0; font-size:12px; line-height:1.55; color:var(--kp-text2); }
.kp-search-thread-composer { flex:0 0 auto; padding:6px 25px 12px; }
.kp-search-thread-composer .kp-search-compose { margin:0 auto; width:min(840px,100%); border-radius:19px; padding:11px 12px 8px; box-shadow:0 10px 34px -23px rgba(48,58,155,.36),0 1px 3px rgba(20,30,80,.04); }
.kp-search-thread-composer .kp-search-compose textarea { min-height:29px; max-height:140px; font-size:14.2px; }
.kp-search-thread-composer .kp-search-send { width:34px; height:34px; }
.kp-search-thread-composer .kp-search-hint { margin-top:4px; font-size:10.8px; }
.kp-search-preview { width:45%; min-width:390px; max-width:660px; flex:0 0 auto; min-height:0; display:flex; flex-direction:column; background:var(--kp-bg); border-left:1px solid var(--kp-border); box-shadow:-5px 0 18px -15px rgba(25,35,85,.22); z-index:20; animation:kp-fade .18s ease both; }
.kp-searchp-top { flex:0 0 auto; display:flex; align-items:center; gap:4px; padding:7px 10px 7px 17px; min-height:47px; border-bottom:1px solid var(--kp-border); }
.kp-searchp-label { flex:1; min-width:0; display:flex; align-items:center; gap:7px; color:var(--kp-text2); font-size:12.2px; font-weight:660; }
.kp-searchp-scroll { flex:1; min-height:0; overflow:auto; padding:22px 28px 60px; }
.kp-searchp-inner { max-width:680px; margin:0 auto; }
.kp-searchp-meta { display:flex; flex-wrap:wrap; align-items:center; gap:7px; color:var(--kp-text3); font-size:11.3px; margin-bottom:8px; }
.kp-searchp-site { display:inline-flex; align-items:center; gap:4px; }
.kp-searchp-heading { font-size:23px; line-height:1.43; letter-spacing:-.35px; font-weight:750; margin:0 0 10px; }
.kp-searchp-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:12px 0 17px; }
.kp-searchp-snippet { padding:11px 13px; border-radius:12px; background:var(--kp-layer); border:1px solid var(--kp-border); color:var(--kp-text2); font-size:12.4px; line-height:1.72; margin-bottom:16px; }
.kp-searchp-divider { height:1px; background:var(--kp-border); margin:17px 0; }
.kp-searchp-loading { display:flex; align-items:center; gap:9px; justify-content:center; padding:40px 10px; color:var(--kp-text2); font-size:13px; text-align:center; }
.kp-searchp-note { margin-top:20px; padding-top:12px; border-top:1px solid var(--kp-border); color:var(--kp-text3); font-size:11.3px; line-height:1.7; }
.kp-searchp-article { font-size:15.2px; line-height:1.88; }
.kp-searchp-article p { margin:0 0 14px; }
.kp-searchp-article .kp-i { margin:10px 0; padding:14px; border-radius:10px; border:1px dashed var(--kp-border2); color:var(--kp-text3); font-size:12px; text-align:center; }

@media (max-width:1000px) { .kp-stats { grid-template-columns:repeat(2,1fr); } .kp-today-grid,.kp-practice-grid { grid-template-columns:1fr; } .kp-cal-layout { grid-template-columns:1fr; } .kp-day-panel { position:static; } .kp-reader-side { width:276px; } .kp-recent-grid { grid-template-columns:repeat(2,1fr); } }
@media (max-width:780px) { .kp-header { padding:0 14px; gap:10px; flex-wrap:wrap; min-height:58px; } .kp-brand-sub { display:none; } .kp-tabs { order:3; width:100%; margin-bottom:8px; overflow:auto; } .kp-tab { flex:1; justify-content:center; } .kp-ai-chip { display:none; } .kp-main { padding:18px 15px 38px; } .kp-hero { padding:22px; } .kp-hero-orb { display:none; } .kp-recent-grid { grid-template-columns:1fr; } .kp-reader-side { display:none; } .kp-reader-scroll { padding:22px 20px 70px; } .kp-article-title { font-size:25px; } .kp-cal-cell { min-height:82px; } .kp-result { padding:0 2px; } }
@media (max-width:1280px) { .kp-brand-sub { display:none; } .kp-tab { padding:0 9px; font-size:12.5px; } .kp-search-preview { width:43%; min-width:350px; } .kp-search-thread-composer { padding-left:16px; padding-right:16px; } }
@media (max-width:1080px) { .kp-search-preview { position:absolute; top:0; right:0; bottom:0; width:min(620px,100%); max-width:none; min-width:0; z-index:40; border-left:1px solid var(--kp-border); box-shadow:-20px 0 60px rgba(15,23,55,.22); } }
@media (max-width:780px) { .kp-main-search { padding:0; overflow:hidden; } .kp-search-top { padding:0 13px; } .kp-search-top-note { display:none; } .kp-search-empty { padding:5vh 15px 26px; } .kp-search-empty h1 { font-size:29px; margin-top:16px; } .kp-search-empty-sub { font-size:13px; } .kp-search-sugs { grid-template-columns:1fr; } .kp-search-compose { padding:12px 12px 9px; border-radius:18px; } .kp-search-mode { padding:5px 7px; } .kp-search-messages { padding:18px 13px 12px; } .kp-search-thread-composer { padding:4px 10px 9px; } .kp-search-src-grid { grid-template-columns:1fr; } .kp-search-qbubble { max-width:92%; font-size:13.6px; } .kp-search-answer { font-size:14px; } .kp-search-history { right:8px; top:48px; } .kp-searchp-scroll { padding:18px 18px 52px; } .kp-searchp-heading { font-size:21px; } .kp-searchp-top { padding-left:11px; } }
`;

    function api(path, options = {}) {
      const method = options.method || (options.body ? 'POST' : 'GET');
      const init = { method, headers: {} };
      if (options.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(options.body); }
      return fetch(API + path, init).then(async (response) => {
        const text = await response.text();
        let data = {};
        try { data = text ? JSON.parse(text) : {}; } catch { throw new Error(response.ok ? '服务器返回了无法识别的内容。' : text || `请求失败（${response.status}）`); }
        if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
        return data;
      });
    }

    function pad2(n) { return String(n).padStart(2, '0'); }
    function toDateStr(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function todayStr() { return toDateStr(new Date()); }
    function parseDate(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
    function addDaysStr(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return toDateStr(d); }
    function weekdayOf(s) { return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][parseDate(s).getDay()]; }
    function formatDay(s) { const d = parseDate(s); return `${d.getMonth() + 1}月${d.getDate()}日`; }
    function formatFullDay(s) { return `${formatDay(s)} ${weekdayOf(s)}`; }
    function relativeDay(s) { const diff = Math.round((parseDate(s) - parseDate(todayStr())) / 86400000); if (diff === 0) return '今天'; if (diff === 1) return '明天'; if (diff === -1) return '昨天'; return diff > 0 ? `${diff} 天后` : `${-diff} 天前`; }
    function minutesText(n) { n = Math.max(0, Number(n) || 0); if (n < 60) return `${n} 分钟`; const hh = Math.floor(n / 60), mm = n % 60; return mm ? `${hh} 小时 ${mm} 分钟` : `${hh} 小时`; }
    function shortTime(iso) { if (!iso) return ''; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
    function greeting() { const hh = new Date().getHours(); return hh < 6 ? '夜深了' : hh < 11 ? '早上好' : hh < 14 ? '中午好' : hh < 18 ? '下午好' : '晚上好'; }
    function isOverdue(task) { return task.status === 'todo' && task.date < todayStr(); }
    function isDueCard(card) { const t = new Date(card.fsrs?.due || 0).getTime(); return Number.isFinite(t) && t <= Date.now() + 30000; }
    function fileToBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => { const s = String(reader.result || ''); resolve(s.slice(s.indexOf(',') + 1)); };
        reader.onerror = () => reject(new Error('读取文件失败，请重试。'));
        reader.readAsDataURL(file);
      });
    }
    function sourceLabel(doc) {
      if (!doc) return '';
      if (doc.sourceType === 'url') { try { return new URL(doc.sourceUrl).hostname.replace(/^www\./, ''); } catch { return '网页'; } }
      if (doc.sourceType === 'text') return '粘贴文本';
      return (doc.mime || '').includes('pdf') ? 'PDF' : (doc.fileName || '本地文件').split('.').pop().toUpperCase();
    }
    function docTypeClass(doc) { return doc.sourceType === 'file' ? 'file' : doc.sourceType === 'text' ? 'text' : ''; }
    // Give the tutor enough of the document to resolve cross-paragraph questions.
    // Short notes are sent whole; long documents send a generous window around the selection.
    function selectionContext(doc, idx, max = 4500) {
      const blocks = doc.blocks || [];
      if (!blocks.length) return String(doc.content || '').slice(0, max);
      const full = blocks.map((b) => b.text || '').join('\n');
      if (full.length <= max) return full;
      const i = idx >= 0 && idx < blocks.length ? idx : 0;
      let start = 0;
      for (let n = 0; n < i; n++) start += (blocks[n].text || '').length + 1;
      const lo = Math.max(0, Math.min(full.length - max, start - Math.floor(max * 0.42)));
      return full.slice(lo, lo + max);
    }
    function noteDraftKey(docId) { return `kp.noteDraft.${docId}`; }

    const ICONS = {
      sun: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41'],
      book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z'],
      calendar: ['M8 2v4M16 2v4M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'],
      target: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'],
      plus: ['M12 5v14M5 12h14'],
      sparkles: ['m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z', 'm19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z', 'm5 2 .7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8L2.5 4.5l1.8-.7L5 2Z'],
      search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'm21 21-4.3-4.3'],
      upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5M12 3v12'],
      link: ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
      file: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z', 'M14 2v6h6M8 13h8M8 17h5'],
      trash: ['M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5'],
      close: ['M18 6 6 18M6 6l12 12'],
      arrowLeft: ['m15 18-6-6 6-6'],
      graph: ['M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7.5 7.5l3.5 6M16.5 7.5 13 13.5'],
      list: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
      edit: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z'],
      download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5M12 15V3'],
      clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 6v6l4 2'],
      check: ['m5 12 4 4L19 6'],
      chevronLeft: ['m15 18-6-6 6-6'],
      chevronRight: ['m9 18 6-6-6-6'],
      chevronDown: ['m6 9 6 6 6-6'],
      send: ['M22 2 11 13M22 2l-7 20-4-9-9-4Z'],
      refresh: ['M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5', 'M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5'],
      warning: ['m12 3 10 18H2L12 3Z', 'M12 9v5M12 17h.01'],
      play: ['m7 4 13 8-13 8Z'],
      cards: ['M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z', 'M8 9h8M8 13h5'],
      note: ['M4 4h16v16H4Z', 'M8 8h8M8 12h8M8 16h5'],
      brain: ['M9.5 4A3.5 3.5 0 0 0 6 7.5v.3A3.5 3.5 0 0 0 4 14a3.5 3.5 0 0 0 3.8 4 3 3 0 0 0 5.2 1.2V5a3 3 0 0 0-3.5-1Z', 'M14.5 4A3.5 3.5 0 0 1 18 7.5v.3a3.5 3.5 0 0 1 2 6.2 3.5 3.5 0 0 1-3.8 4 3 3 0 0 1-5.2 1.2V5a3 3 0 0 1 3.5-1Z'],
      flame: ['M12 22c4 0 7-3 7-7 0-3-2-5-3.5-7C14 5.5 13 3 13 2c-1 4-3 5-3 8-1-1-2-2-2.5-3.5C6 8.5 5 11 5 15c0 4 3 7 7 7Z'],
      info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 16v-4M12 8h.01'],
      lightbulb: ['M9 18h6M10 22h4', 'M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z'],
      translate: ['m5 8 4 4M9 8l-4 4M3 5h7M14 4h3l4 9M15 20l4-10 4 10M16.5 16h5'],
      arrowRight: ['M5 12h14M13 6l6 6-6 6'],
    };
    function Icon({ name, size = 18, strokeWidth = 1.8, style, className }) {
      const paths = ICONS[name] || ICONS.info;
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', style: { flex: '0 0 auto', display: 'inline-block', ...(style || {}) }, className }, paths.map((d, i) => h('path', { key: i, d })));
    }

    function inlineMd(text, onCitation) {
      const out = [];
      const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\[S\d+\])/g;
      let last = 0, m, idx = 0;
      while ((m = re.exec(text))) {
        if (m.index > last) out.push(text.slice(last, m.index));
        const token = m[0];
        if (token.startsWith('**')) out.push(h('strong', { key: idx++ }, token.slice(2, -2)));
        else if (token.startsWith('`')) out.push(h('code', { key: idx++ }, token.slice(1, -1)));
        else if (/^\[S\d+\]$/.test(token)) {
          const sourceId = token.slice(1, -1);
          if (onCitation) out.push(h('button', { key: idx++, type: 'button', className: 'kp-search-cite', title: `查看来源 ${sourceId}`, onClick: () => onCitation(sourceId) }, sourceId));
          else out.push(token);
        }
        else { const mm = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/); if (mm && /^https?:/i.test(mm[2])) out.push(h('a', { key: idx++, href: mm[2], target: '_blank', rel: 'noreferrer', style: { color: 'var(--kp-accent)' } }, mm[1])); else out.push(token); }
        last = m.index + token.length;
      }
      if (last < text.length) out.push(text.slice(last));
      return out;
    }

    function Markdown({ text, className, onCitation }) {
      const lines = String(text || '').replace(/\r/g, '').split('\n');
      const blocks = [];
      let i = 0, key = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }
        if (/^\s*```/.test(line)) { i++; const buf = []; while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]); i++; blocks.push(h('pre', { key: key++ }, h('code', null, buf.join('\n')))); continue; }
        const hm = line.match(/^(#{1,4})\s+(.+)$/);
        if (hm) { blocks.push(h('h3', { key: key++, style: hm[1].length <= 2 ? { fontSize: 17 } : { fontSize: 15 } }, inlineMd(hm[2], onCitation))); i++; continue; }
        if (/^\s*[-*+]\s+/.test(line)) { const items = []; while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, '')); blocks.push(h('ul', { key: key++ }, items.map((t, n) => h('li', { key: n }, inlineMd(t, onCitation))))); continue; }
        if (/^\s*\d+[.)]\s+/.test(line)) { const start = Number(line.match(/^\s*(\d+)/)?.[1]) || 1; const items = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, '')); blocks.push(h('ol', { key: key++, start }, items.map((t, n) => h('li', { key: n }, inlineMd(t, onCitation))))); continue; }
        if (/^\s*>\s?/.test(line)) { const buf = []; while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, '')); blocks.push(h('blockquote', { key: key++ }, buf.map((t, n) => h('div', { key: n }, inlineMd(t, onCitation))))); continue; }
        const para = [];
        while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,4}\s|[-*+]\s|\d+[.)]\s|>)/.test(lines[i])) para.push(lines[i++]);
        if (!para.length) para.push(lines[i++]);
        blocks.push(h('p', { key: key++ }, para.flatMap((t, n) => n ? [h('br', { key: 'br' + n }), ...inlineMd(t, onCitation)] : inlineMd(t, onCitation))));
      }
      return h('div', { className: 'kp-md ' + (className || '') }, blocks);
    }

    function Modal({ title, subtitle, children, footer, onClose, size = '', zIndex }) {
      useEffect(() => { const onKey = (e) => { if (e.key === 'Escape') onClose?.(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [onClose]);
      return h('div', { className: 'kp-overlay', style: zIndex ? { zIndex } : undefined, onMouseDown: (e) => { if (e.target === e.currentTarget) onClose?.(); } },
        h('div', { className: 'kp-modal ' + size, role: 'dialog', 'aria-modal': 'true' },
          h('div', { className: 'kp-modal-head' }, h('div', null, h('h2', { className: 'kp-modal-title' }, title), subtitle ? h('p', { className: 'kp-modal-sub' }, subtitle) : null), h('button', { className: 'kp-iconbtn', onClick: onClose, 'aria-label': '关闭' }, h(Icon, { name: 'close', size: 18 }))),
          h('div', { className: 'kp-modal-body kp-scroll' }, children),
          footer ? h('div', { className: 'kp-modal-foot' }, footer) : null));
    }

    function EmptyState({ icon = 'sparkles', title, desc, action }) {
      return h('div', { className: 'kp-empty' },
        h('div', { className: 'kp-empty-icon' }, h(Icon, { name: icon, size: 24 })),
        h('div', { className: 'kp-empty-title' }, title),
        desc ? h('div', { className: 'kp-empty-desc' }, desc) : null,
        action || null);
    }

    function TodayView({ snap, refresh, notify, onOpenDoc, onNavigate, onStartReview, onOpenImport, onOpenTask }) {
      const [busyId, setBusyId] = useState(null);
      const today = todayStr();
      const dueCards = snap.cards.filter(isDueCard);
      const todayTasks = snap.tasks.filter((t) => t.date === today).sort((a, b) => String(a.time || '99:99').localeCompare(String(b.time || '99:99')) || String(a.createdAt).localeCompare(String(b.createdAt)));
      const overdue = snap.tasks.filter(isOverdue);
      const lastDoc = snap.documents.find((d) => d.id === snap.settings?.lastDocId) || null;
      const recentDocs = [...snap.documents].sort((a, b) => String(b.lastOpenedAt || b.createdAt).localeCompare(String(a.lastOpenedAt || a.createdAt))).slice(0, 3);
      const activityDates = new Set(snap.activity.map((a) => toDateStr(new Date(a.at))));
      let streak = 0;
      let cursor = today;
      if (!activityDates.has(cursor)) cursor = addDaysStr(cursor, -1);
      while (activityDates.has(cursor)) { streak++; cursor = addDaysStr(cursor, -1); }
      const doneToday = todayTasks.filter((t) => t.status === 'done').reduce((n, t) => n + (Number(t.minutes) || 0), 0);
      let hero;
      if (overdue.length) hero = { kicker: '需要一点小调整', title: `有 ${overdue.length} 项任务已逾期，别急，重新排一下就回到正轨`, desc: '把没完成的安排挪到今天或更适合的时间。计划是为你服务的，不是用来制造焦虑的。', cta: '去日历调整', icon: 'calendar', action: () => onNavigate('calendar') };
      else if (dueCards.length) hero = { kicker: '现在最该做什么', title: `先花几分钟，复习 ${dueCards.length} 张到期闪卡`, desc: '记忆在“快要忘记”的时候复习最牢固。完成后，今天的新内容会学得更轻松。', cta: '开始今日复习', icon: 'cards', action: onStartReview };
      else if (todayTasks.some((t) => t.status === 'todo')) { const next = todayTasks.find((t) => t.status === 'todo'); hero = { kicker: '今天最该做的一件事', title: next.title, desc: `预计 ${minutesText(next.minutes)}${next.time ? ` · 安排在 ${next.time}` : ''}${next.reason ? ` · ${next.reason}` : ''}`, cta: '查看今日安排', icon: 'sun', action: () => onNavigate('calendar') }; }
      else if (lastDoc) hero = { kicker: '继续上次的阅读', title: `接着读《${lastDoc.title}》`, desc: lastDoc.summary || '每天读一点，遇到不懂的就选中文字直接问 DSH，把想法写成自己的笔记。', cta: '继续阅读', icon: 'book', action: () => onOpenDoc(lastDoc.id) };
      else hero = { kicker: '欢迎来到知识平台', title: '从第一份资料开始，搭建你的第二大脑', desc: '导入一个网页、PDF 或自己的笔记。AI 会自动整理摘要和标签，你只需要专注阅读与理解。', cta: '添加第一份资料', icon: 'sparkles', action: onOpenImport };

      async function toggleTask(id) {
        setBusyId(id);
        try { await api('/task/toggle', { body: { id } }); await refresh(); } catch (e) { notify(e.message, 'error'); } finally { setBusyId(null); }
      }

      const week = useMemo(() => {
        const days = Array.from({ length: 7 }, (_, i) => addDaysStr(today, i - 6));
        const values = days.map((d) => {
          let m = snap.tasks.filter((t) => t.status === 'done' && t.completedAt && toDateStr(new Date(t.completedAt)) === d).reduce((n, t) => n + (Number(t.minutes) || 0), 0);
          for (const a of snap.activity) {
            if (toDateStr(new Date(a.at)) !== d) continue;
            if (a.type === 'quiz_completed') m += 15;
            else if (a.type === 'card_reviewed') m += 3;
            else if (a.type === 'opened') m += 5;
          }
          return m;
        });
        return { days, values, max: Math.max(30, ...values) };
      }, [snap, today]);

      return h('div', { className: 'kp-wrap kp-anim' },
        h('div', { className: 'kp-hero' },
          h('div', { className: 'kp-hero-main' },
            h('div', { className: 'kp-hero-kicker' }, h(Icon, { name: 'sparkles', size: 13 }), hero.kicker),
            h('h1', { className: 'kp-hero-title' }, hero.title),
            h('p', { className: 'kp-hero-sub' }, hero.desc),
            h('button', { className: 'kp-btn kp-hero-btn lg', onClick: hero.action }, h(Icon, { name: hero.icon, size: 17 }), hero.cta, h(Icon, { name: 'arrowRight', size: 16 }))),
          h('div', { className: 'kp-hero-orb', 'aria-hidden': 'true' },
            h('div', { className: 'kp-hero-orb-inner' },
              h(Icon, { name: dueCards.length ? 'cards' : 'lightbulb', size: 36, strokeWidth: 1.5 }),
              h('div', { style: { fontSize: '12px', marginTop: '5px', fontWeight: 650, opacity: .9 } }, dueCards.length ? `${dueCards.length} 张待复习` : '保持好奇')))),
        h('div', { className: 'kp-stats' },
          h('div', { className: 'kp-card kp-stat' }, h('div', { className: 'kp-stat-icon amber' }, h(Icon, { name: 'flame', size: 20 })), h('div', null, h('div', { className: 'kp-stat-num' }, `${streak} 天`), h('div', { className: 'kp-stat-label' }, '连续学习'))),
          h('div', { className: 'kp-card kp-stat' }, h('div', { className: 'kp-stat-icon' }, h(Icon, { name: 'book', size: 20 })), h('div', null, h('div', { className: 'kp-stat-num' }, `${snap.documents.length} 份`), h('div', { className: 'kp-stat-label' }, '知识资料'))),
          h('div', { className: 'kp-card kp-stat' }, h('div', { className: 'kp-stat-icon green' }, h(Icon, { name: 'cards', size: 20 })), h('div', null, h('div', { className: 'kp-stat-num' }, `${dueCards.length} 张`), h('div', { className: 'kp-stat-label' }, '到期复习'))),
          h('div', { className: 'kp-card kp-stat' }, h('div', { className: 'kp-stat-icon purple' }, h(Icon, { name: 'clock', size: 20 })), h('div', null, h('div', { className: 'kp-stat-num' }, minutesText(doneToday)), h('div', { className: 'kp-stat-label' }, '今日已完成')))),
        h('div', { className: 'kp-today-grid' },
          h('div', { className: 'kp-card kp-card-pad' },
            h('div', { className: 'kp-between' },
              h('h2', { className: 'kp-section-title' }, h(Icon, { name: 'sun', size: 17, style: { color: 'var(--kp-accent)' } }), `${formatFullDay(today)} · 今日专注`),
              h('button', { className: 'kp-btn sm soft', onClick: () => onOpenTask(today) }, h(Icon, { name: 'plus', size: 14 }), '加一项')),
            todayTasks.length ? h('div', { className: 'kp-list' }, todayTasks.map((task) => h('div', { className: 'kp-task-row', key: task.id },
              h('button', { className: 'kp-check ' + (task.status === 'done' ? 'done' : ''), onClick: () => toggleTask(task.id), disabled: busyId === task.id, 'aria-label': task.status === 'done' ? '标记为未完成' : '标记为完成' }, busyId === task.id ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'check', size: 13, strokeWidth: 2.4 })),
              h('div', { style: { flex: 1, minWidth: 0, cursor: 'pointer' }, onClick: () => onNavigate('calendar') },
                h('div', { className: 'kp-task-title ' + (task.status === 'done' ? 'done' : '') }, task.title),
                h('div', { className: 'kp-task-meta' }, h('span', { className: 'kp-chip ' + (task.kind === 'review' ? 'green' : task.kind === 'practice' ? 'accent' : task.kind === 'other' ? 'amber' : 'accent') }, ({ read: '阅读', review: '复习', practice: '练习', other: '其他' })[task.kind] || '任务'), task.time ? h('span', null, h(Icon, { name: 'clock', size: 12, style: { verticalAlign: '-2px', marginRight: 2 } }), task.time) : null, h('span', null, minutesText(task.minutes)), task.source === 'ai' ? h('span', null, 'AI 安排') : null)))))
              : h(EmptyState, { icon: 'sun', title: '今天还没有安排', desc: '添加一项小任务，或让 AI 根据你的学习状态生成一份可调整的计划。', action: h('div', { className: 'kp-row', style: { justifyContent: 'center' } }, h('button', { className: 'kp-btn primary sm', onClick: () => onOpenTask(today) }, h(Icon, { name: 'plus', size: 14 }), '添加任务'), h('button', { className: 'kp-btn sm', onClick: () => onNavigate('calendar') }, h(Icon, { name: 'sparkles', size: 14 }), 'AI 排程')) }),
            overdue.length ? h('div', { className: 'kp-alert', style: { marginTop: 14, marginBottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 } }, h('span', null, `有 ${overdue.length} 项任务已逾期`), h('button', { className: 'kp-btn sm amber', onClick: () => onNavigate('calendar') }, '去处理')) : null),
          h('div', { className: 'kp-card kp-card-pad' },
            h('div', { className: 'kp-between' }, h('h2', { className: 'kp-section-title' }, h(Icon, { name: 'flame', size: 17, style: { color: 'var(--kp-amber)' } }), '本周学习足迹'), h('span', { className: 'kp-dim' }, '近 7 天')),
            h('div', { className: 'kp-week' }, week.days.map((d, i) => h('div', { className: 'kp-week-col', key: d, title: `${formatDay(d)}：约 ${week.values[i]} 分钟` },
              h('div', { className: 'kp-week-track' }, h('div', { className: 'kp-week-bar', style: { height: `${Math.max(5, Math.round(week.values[i] / week.max * 100))}%`, opacity: week.values[i] ? 1 : .28 } })),
              h('span', { className: 'kp-week-day' }, d === today ? '今天' : weekdayOf(d).slice(1))))),
            h('div', { className: 'kp-note-text kp-muted', style: { fontSize: 12, marginTop: 12, display: 'flex', gap: 7, alignItems: 'flex-start' } }, h(Icon, { name: 'lightbulb', size: 15, style: { color: 'var(--kp-amber)', marginTop: 2 } }), h('span', null, '每一次阅读、复习与检测，都会留下痕迹。不用追求完美，只要今天比昨天多懂一点。')),
            h('div', { className: 'kp-wrapflex', style: { marginTop: 13 } }, h('button', { className: 'kp-btn soft sm', onClick: onStartReview, disabled: !dueCards.length }, h(Icon, { name: 'cards', size: 14 }), dueCards.length ? `复习 ${dueCards.length} 张闪卡` : '暂无到期闪卡'), h('button', { className: 'kp-btn sm', onClick: () => onNavigate('practice') }, h(Icon, { name: 'target', size: 14 }), '做一组检测')))),
        h('div', { className: 'kp-between', style: { marginTop: 25, marginBottom: 3 } },
          h('h2', { className: 'kp-section-title' }, h(Icon, { name: 'book', size: 17, style: { color: 'var(--kp-accent)' } }), '最近资料'),
          snap.documents.length ? h('button', { className: 'kp-btn sm', onClick: () => onNavigate('library') }, '全部资料', h(Icon, { name: 'arrowRight', size: 14 })) : null),
        recentDocs.length ? h('div', { className: 'kp-recent-grid' }, recentDocs.map((doc) => h('div', { className: 'kp-card kp-hovercard kp-mini-doc', key: doc.id, onClick: () => onOpenDoc(doc.id) },
          h('div', { className: 'kp-between', style: { alignItems: 'flex-start' } }, h('div', { className: 'kp-doc-type ' + docTypeClass(doc) }, h(Icon, { name: doc.sourceType === 'url' ? 'link' : 'file', size: 17 })), h('span', { className: 'kp-chip ' + (doc.aiStatus === 'done' ? 'green' : doc.aiStatus === 'error' ? 'red' : '') }, doc.aiStatus === 'done' ? 'AI 已整理' : doc.aiStatus === 'error' ? '待重试' : doc.aiStatus === 'pending' ? 'AI 整理中' : '待整理')),
          h('div', { className: 'kp-ellipsis', style: { fontWeight: 680, fontSize: 14 } }, doc.title),
          h('div', { className: 'kp-line2 kp-muted', style: { fontSize: 12, minHeight: 38 } }, doc.summary || '打开资料，AI 会自动提炼摘要、标签和核心概念。'),
          h('div', { className: 'kp-doc-foot' }, h('span', null, doc.sourceType === 'url' ? sourceLabel(doc) : (doc.fileName || doc.sourceType === 'text' ? sourceLabel(doc) : '资料')), h('span', null, `${doc.readingMinutes || 1} 分钟阅读`))))) : h('div', { className: 'kp-card' }, h(EmptyState, { icon: 'book', title: '知识库还是空的', desc: '把正在学的网页、论文或笔记放进来，开始建立属于自己的知识网络。', action: h('button', { className: 'kp-btn primary', onClick: onOpenImport }, h(Icon, { name: 'plus', size: 16 }), '添加资料') })));
    }

    function ImportModal({ onClose, onImported }) {
      const [tab, setTab] = useState('url');
      const [url, setUrl] = useState('');
      const [textTitle, setTextTitle] = useState('');
      const [text, setText] = useState('');
      const [file, setFile] = useState(null);
      const [over, setOver] = useState(false);
      const [busy, setBusy] = useState(false);
      const [busyText, setBusyText] = useState('正在添加…');
      const [error, setError] = useState('');
      const inputRef = useRef(null);

      function chooseFile(f) { if (!f) return; setFile(f); setError(''); }
      async function submit() {
        if (busy) return;
        setError('');
        try {
          let doc;
          if (tab === 'url') {
            if (!/^https?:\/\//i.test(url.trim())) throw new Error('请输入以 http:// 或 https:// 开头的完整链接。');
            setBusyText('正在智能读取网页…'); setBusy(true);
            ({ doc } = await api('/import', { body: { kind: 'url', url: url.trim() } }));
          } else if (tab === 'file') {
            if (!file) throw new Error('请先选择一个文件。');
            if (file.size > 45 * 1024 * 1024) throw new Error('文件超过 45 MB，请压缩或拆分后再上传。');
            setBusyText('正在解析文件…'); setBusy(true);
            const dataBase64 = await fileToBase64(file);
            ({ doc } = await api('/import', { body: { kind: 'file', name: file.name, mime: file.type, dataBase64 } }));
          } else {
            if (text.trim().length < 2) throw new Error('请粘贴一些需要学习的内容。');
            setBusyText('正在保存文本…'); setBusy(true);
            ({ doc } = await api('/import', { body: { kind: 'text', title: textTitle.trim() || '我的学习笔记', text: text.trim() } }));
          }
          await onImported(doc);
        } catch (e) { setError(e.message || '导入失败，请重试。'); setBusy(false); }
      }
      const tabs = [['url', '网页链接', 'link'], ['file', '上传文件', 'upload'], ['text', '粘贴文本', 'note']];
      return h(Modal, { title: '添加学习资料', subtitle: '导入后自动整理摘要与标签；公式、图片和扫描件交给 DSH 识别。', onClose: busy ? () => {} : onClose,
        footer: [
          h('button', { key: 'cancel', className: 'kp-btn', onClick: onClose, disabled: busy }, '取消'),
          h('button', { key: 'go', className: 'kp-btn primary', onClick: submit, disabled: busy }, busy ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'sparkles', size: 15 }), busy ? busyText : '添加到知识库'),
        ] },
        h('div', { className: 'kp-tabsline' }, tabs.map(([k, label, icon]) => h('button', { key: k, className: tab === k ? 'active' : '', onClick: () => { if (!busy) { setTab(k); setError(''); } } }, h(Icon, { name: icon, size: 15 }), label))),
        error ? h('div', { className: 'kp-errorbox' }, error) : null,
        tab === 'url' ? h('div', null,
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '网页地址'), h('input', { className: 'kp-input', autoFocus: true, placeholder: 'https://example.com/article', value: url, onChange: (e) => setUrl(e.target.value), disabled: busy, onKeyDown: (e) => { if (e.key === 'Enter') submit(); } })),
          h('div', { className: 'kp-format-note' }, '会自动尝试网页直连、真实浏览器渲染（支持动态页面）、DSH 网页读取与联网检索。找不到原文时只采用与链接或标题明确匹配的索引快照，并醒目标注为“非原文全文”。登录、付费或验证码拦截的页面（例如部分飞书 / 腾讯文档、知乎）若不提供可读副本，请登录后复制正文用“粘贴文本”，或导出为 PDF / 图片再上传。导入时会尽量保留正文中的图片、公式和表格；长资料原文完整可读，AI 导读读取前 14,000 字。'),
          h('div', { className: 'kp-format-note', style: { marginTop: 8 } }, '示例：', h('button', { className: 'kp-chipbtn', type: 'button', onClick: () => setUrl('https://caojiahao2.github.io/deep-learning-notes/') }, '深度学习笔记'), h('span', { style: { margin: '0 5px' } }, '或直接粘贴你收藏的链接。')))
          : tab === 'file' ? h('div', null,
            h('input', { ref: inputRef, type: 'file', accept: '.pdf,.docx,.pptx,.xlsx,.md,.markdown,.txt,.html,.htm,.csv,.json,.png,.jpg,.jpeg,.webp,.gif', style: { display: 'none' }, onChange: (e) => chooseFile(e.target.files?.[0]) }),
            h('div', { className: 'kp-drop ' + (over ? 'over' : ''), role: 'button', tabIndex: 0, onClick: () => !busy && inputRef.current?.click(), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }, onDragOver: (e) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e) => { e.preventDefault(); setOver(false); chooseFile(e.dataTransfer?.files?.[0]); } },
              h('div', { className: 'kp-drop-icon' }, h(Icon, { name: file ? 'file' : 'upload', size: 24 })),
              h('div', { style: { fontWeight: 650, fontSize: 14 } }, file ? file.name : '拖拽文件到这里，或点击选择'),
              h('div', { className: 'kp-dim', style: { marginTop: 4 } }, file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · 点击可更换文件` : '每次一个文件，最大 45 MB')),
            h('div', { className: 'kp-format-note' }, '支持 PDF、Word (.docx)、PowerPoint (.pptx)、Excel (.xlsx)、Markdown、TXT、HTML、CSV、JSON，以及 PNG / JPG / WebP / GIF 图片。原始文件与文中图片只保存在本机；公式会排版，扫描页和图片中的文字、LaTeX 公式与图表由当前 DSH 多模态模型识别（单次最多 8 张图片 / 8 页 PDF，超出的部分保留原文）。识别结果可能有误，请对照原文件；不支持旧版 .doc / .ppt 与 .epub，可先另存为新格式。长资料原文完整可读。'))
          : h('div', null,
            h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '标题（可选）'), h('input', { className: 'kp-input', value: textTitle, placeholder: '例如：Transformer 学习笔记', onChange: (e) => setTextTitle(e.target.value), disabled: busy })),
            h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '内容'), h('textarea', { className: 'kp-textarea', style: { minHeight: 220 }, placeholder: '把网页正文、课程笔记或你的想法粘贴到这里。支持 # 标题、- 列表等 Markdown 写法。', value: text, onChange: (e) => setText(e.target.value), disabled: busy })),
            h('div', { className: 'kp-format-note' }, '适合无法自动抓取的网页、飞书 / 腾讯文档的正文或你自己的学习记录。支持 Markdown 与 LaTeX 公式（$…$、$$…$$、\\(...\\)、\\[...\\]），公式会自动排版。粘贴的文字会保留；AI 导读只读前 14,000 字，单篇出题读前 11,000 字，原文仍可完整阅读。')));
    }

    function KnowledgeGraph({ docs, onOpenDoc }) {
      const [hover, setHover] = useState(null);
      const layout = useMemo(() => {
        const shown = docs.slice(0, 12);
        const tagMap = new Map();
        for (const d of shown) for (const tag of d.tags || []) tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
        const tags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
        const W = 900, H = 560, cx = W / 2, cy = H / 2;
        const docNodes = shown.map((d, i) => {
          const n = shown.length;
          const angle = (Math.PI * 2 * i) / Math.max(1, n) - Math.PI / 2;
          const rx = n <= 2 ? 115 : n <= 4 ? 190 : 245;
          const ry = n <= 2 ? 80 : n <= 4 ? 125 : 155;
          return { type: 'doc', id: 'd:' + d.id, docId: d.id, label: d.title, x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry * (n === 1 ? 0 : 1), r: 25 + Math.min(8, (d.tags?.length || 0)) };
        });
        const tagNodes = tags.map(([tag, count], i) => {
          const n = tags.length;
          const angle = (Math.PI * 2 * i) / Math.max(1, n) - Math.PI / 2 + 0.26;
          return { type: 'tag', id: 't:' + tag, label: tag, x: cx + Math.cos(angle) * 405, y: cy + Math.sin(angle) * 235, r: 13 + Math.min(11, count * 3.5), count };
        });
        const edges = [];
        for (const d of shown) for (const tag of d.tags || []) {
          if (!tagNodes.some((n) => n.label === tag)) continue;
          edges.push({ from: 'd:' + d.id, to: 't:' + tag, docId: d.id });
        }
        return { W, H, docNodes, tagNodes, edges };
      }, [docs]);
      if (!docs.length) return h('div', { className: 'kp-card' }, h(EmptyState, { icon: 'graph', title: '图谱还在等待第一颗星', desc: '导入带主题标签的资料后，这里会自动连接资料与知识主题。' }));
      const pos = new Map([...layout.docNodes, ...layout.tagNodes].map((n) => [n.id, n]));
      const activeDocs = new Set(layout.edges.filter((e) => hover && (e.from === hover || e.to === hover)).map((e) => e.docId));
      return h('div', { className: 'kp-card kp-graph-wrap' },
        h('div', { className: 'kp-between', style: { padding: '6px 8px 0' } },
          h('div', null, h('h2', { className: 'kp-section-title' }, h(Icon, { name: 'graph', size: 17, style: { color: 'var(--kp-accent)' } }), '知识星图'), h('div', { className: 'kp-dim', style: { marginTop: 3 } }, '资料因共同主题而连接。点击资料节点打开阅读，悬停查看关联。')),
          h('div', { className: 'kp-row kp-dim' }, h('span', { style: { width: 9, height: 9, borderRadius: '50%', background: 'var(--kp-accent)', display: 'inline-block' } }), '资料', h('span', { style: { width: 9, height: 9, borderRadius: '50%', background: '#e8a64a', display: 'inline-block', marginLeft: 8 } }), '主题标签')),
        h('svg', { className: 'kp-graph-svg', viewBox: `0 0 ${layout.W} ${layout.H}`, role: 'img', 'aria-label': '资料与主题标签的知识图谱' },
          h('defs', null,
            h('radialGradient', { id: 'kpDocGrad', cx: '35%', cy: '30%' }, h('stop', { offset: '0%', stopColor: '#7f91ff' }), h('stop', { offset: '100%', stopColor: '#4759e6' })),
            h('radialGradient', { id: 'kpTagGrad', cx: '35%', cy: '30%' }, h('stop', { offset: '0%', stopColor: '#ffe0a6' }), h('stop', { offset: '100%', stopColor: '#e8a64a' })),
            h('radialGradient', { id: 'kpGraphBg', cx: '50%', cy: '50%' }, h('stop', { offset: '0%', stopColor: 'var(--kp-accent)', stopOpacity: '.07' }), h('stop', { offset: '75%', stopColor: 'var(--kp-accent)', stopOpacity: '0' }))),
          h('circle', { cx: layout.W / 2, cy: layout.H / 2, r: 270, fill: 'url(#kpGraphBg)' }),
          h('circle', { cx: layout.W / 2, cy: layout.H / 2, r: 175, fill: 'none', stroke: 'var(--kp-border)', strokeDasharray: '3 8', opacity: .75 }),
          layout.edges.map((e, i) => { const a = pos.get(e.from), b = pos.get(e.to); const active = hover && (e.from === hover || e.to === hover); return h('line', { key: i, x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: active ? 'var(--kp-accent)' : 'var(--kp-border2)', strokeWidth: active ? 2 : 1.1, opacity: hover ? (active ? .72 : .13) : .42, style: { transition: 'opacity .15s' } }); }),
          layout.tagNodes.map((n) => { const active = hover === n.id; const dim = hover && hover.startsWith('d:') && !layout.edges.some((e) => e.to === n.id && e.from === hover); return h('g', { key: n.id, transform: `translate(${n.x} ${n.y})`, opacity: dim ? .28 : 1, style: { cursor: 'default', transition: 'opacity .15s' }, onMouseEnter: () => setHover(n.id), onMouseLeave: () => setHover(null) },
            h('circle', { r: n.r + (active ? 4 : 0), fill: 'url(#kpTagGrad)', stroke: 'var(--kp-bg)', strokeWidth: 3, style: { filter: 'drop-shadow(0 4px 8px rgba(170,110,20,.18))' } }),
            h('text', { textAnchor: 'middle', y: n.r + 17, fontSize: 12, fontWeight: 600, fill: 'var(--kp-text2)' }, `${n.label}${n.count > 1 ? ` · ${n.count}` : ''}`)); }),
          layout.docNodes.map((n) => { const active = hover === n.id; const dim = hover && hover !== n.id && !(hover.startsWith('t:') && layout.edges.some((e) => e.from === n.id && e.to === hover)); return h('g', { key: n.id, transform: `translate(${n.x} ${n.y})`, opacity: dim ? .3 : 1, style: { cursor: 'pointer', transition: 'opacity .15s' }, onMouseEnter: () => setHover(n.id), onMouseLeave: () => setHover(null), onClick: () => onOpenDoc(n.docId) },
            active ? h('circle', { r: n.r + 9, fill: 'none', stroke: 'var(--kp-accent)', strokeWidth: 1.5, opacity: .45 }) : null,
            h('circle', { r: n.r, fill: 'url(#kpDocGrad)', stroke: 'var(--kp-bg)', strokeWidth: 3.5, style: { filter: 'drop-shadow(0 7px 13px rgba(55,69,195,.25))' } }),
            h('text', { textAnchor: 'middle', y: 5, fontSize: 13, fontWeight: 760, fill: '#fff' }, (n.label || '资').slice(0, 1)),
            h('text', { textAnchor: 'middle', y: n.r + 19, fontSize: 12.5, fontWeight: 650, fill: 'var(--kp-text)' }, n.label.length > 12 ? `${n.label.slice(0, 12)}…` : n.label),
            h('title', null, `${n.label} · ${docs.find((d) => d.id === n.docId)?.readingMinutes || 1} 分钟阅读`)); })));
    }

    function LibraryView({ snap, refresh, notify, onOpenDoc, onOpenImport }) {
      const [search, setSearch] = useState('');
      const [tag, setTag] = useState('全部');
      const [mode, setMode] = useState('list');
      const [deletingId, setDeletingId] = useState(null);
      async function deleteDoc(event, doc) {
        event.preventDefault(); event.stopPropagation();
        if (deletingId) return;
        if (!window.confirm(`确定删除《${doc.title}》吗？\n相关的笔记、闪卡和本地图片会一起删除，原始文件也会移除。检测历史会保留。`)) return;
        setDeletingId(doc.id);
        try {
          await api('/doc/delete', { body: { id: doc.id } });
          await refresh(); notify(`已删除《${doc.title}》`, 'success');
        } catch (e) { notify(e.message || '删除失败，请稍后重试。', 'error'); }
        finally { setDeletingId(null); }
      }
      const tags = useMemo(() => { const map = new Map(); for (const d of snap.documents) for (const t of d.tags || []) map.set(t, (map.get(t) || 0) + 1); return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12); }, [snap.documents]);
      const docs = useMemo(() => {
        const q = search.trim().toLowerCase();
        return [...snap.documents].filter((d) => (tag === '全部' || (d.tags || []).includes(tag)) && (!q || `${d.title} ${d.summary || ''} ${(d.tags || []).join(' ')} ${(d.concepts || []).join(' ')}`.toLowerCase().includes(q))).sort((a, b) => String(b.lastOpenedAt || b.createdAt).localeCompare(String(a.lastOpenedAt || a.createdAt)));
      }, [snap.documents, search, tag]);
      const filtering = !!search.trim() || tag !== '全部';
      return h('div', { className: 'kp-wrap kp-anim' },
        h('div', { className: 'kp-title-row' },
          h('div', null, h('h1', { className: 'kp-page-title' }, '我的知识库'), h('p', { className: 'kp-page-sub' }, `${snap.documents.length} 份资料 · 把碎片变成彼此连接的理解`)),
          h('button', { className: 'kp-btn primary lg', onClick: onOpenImport }, h(Icon, { name: 'plus', size: 17 }), '添加资料')),
        h('div', { className: 'kp-toolbar' },
          h('div', { className: 'kp-search' }, h('span', { className: 'kp-search-icon' }, h(Icon, { name: 'search', size: 16 })), h('input', { className: 'kp-input', placeholder: '搜索标题、摘要、标签或概念…', value: search, onChange: (e) => setSearch(e.target.value) })),
          h('div', { className: 'kp-wrapflex', style: { flex: 1, minWidth: 200 } }, h('button', { className: 'kp-filter ' + (tag === '全部' ? 'active' : ''), onClick: () => setTag('全部') }, '全部'), tags.map(([t, n]) => h('button', { key: t, className: 'kp-filter ' + (tag === t ? 'active' : ''), onClick: () => setTag(t) }, `${t} ${n}`))),
          h('div', { className: 'kp-seg' }, h('button', { className: mode === 'list' ? 'active' : '', onClick: () => setMode('list'), title: '列表视图' }, h(Icon, { name: 'list', size: 14 }), '列表'), h('button', { className: mode === 'graph' ? 'active' : '', onClick: () => setMode('graph'), title: '知识图谱' }, h(Icon, { name: 'graph', size: 14 }), '图谱'))),
        mode === 'graph' ? h(KnowledgeGraph, { docs, onOpenDoc }) : docs.length ? h('div', { className: 'kp-doc-grid' }, docs.map((doc) => h('article', { key: doc.id, className: 'kp-card kp-hovercard kp-doc-card', onClick: () => onOpenDoc(doc.id) },
          h('div', { className: 'kp-between', style: { alignItems: 'flex-start' } }, h('div', { className: 'kp-doc-type ' + docTypeClass(doc) }, h(Icon, { name: doc.sourceType === 'url' ? 'link' : doc.sourceType === 'text' ? 'note' : 'file', size: 17 })), h('div', { className: 'kp-row', style: { gap: 5 } }, doc.aiStatus === 'pending' ? h('span', { className: 'kp-chip accent' }, h('span', { className: 'kp-spinner sm', style: { width: 10, height: 10 } }), 'AI 整理中') : doc.aiStatus === 'error' ? h('span', { className: 'kp-chip red' }, '整理失败') : doc.aiStatus === 'done' ? h('span', { className: 'kp-chip green' }, 'AI 已整理') : null,
            h('button', { type: 'button', className: 'kp-iconbtn danger kp-doc-delete', title: `删除《${doc.title}》`, 'aria-label': `删除资料：${doc.title}`, disabled: deletingId === doc.id, onClick: (e) => deleteDoc(e, doc), onMouseDown: (e) => e.stopPropagation() }, deletingId === doc.id ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'trash', size: 15 })))),
          h('h3', { className: 'kp-doc-title kp-line2', title: doc.title }, doc.title),
          h('div', { className: 'kp-doc-summary kp-line2' }, doc.summary || '还没有摘要。打开资料后可让 AI 自动整理，也可以点击“重新整理”。'),
          h('div', { className: 'kp-wrapflex', style: { gap: 5 } }, (doc.tags || []).slice(0, 4).map((t) => h('span', { key: t, className: 'kp-chip accent' }, '# ', t))),
          h('div', { className: 'kp-doc-foot' }, h('span', { className: 'kp-ellipsis', style: { maxWidth: 150 } }, `${sourceLabel(doc)} · ${doc.readingMinutes || 1} 分钟`), h('span', { className: 'kp-row', style: { gap: 4 } }, h(Icon, { name: 'clock', size: 12 }), doc.lastOpenedAt ? shortTime(doc.lastOpenedAt) : shortTime(doc.createdAt))))))
          : h('div', { className: 'kp-card' }, h(EmptyState, { icon: filtering ? 'search' : 'book', title: filtering ? '没有找到匹配的资料' : '让第一份资料进来', desc: filtering ? '试试更短的关键词，或清除标签筛选。' : '可以是一个好网页、一篇 PDF 论文、一段课程讲义，或你自己的笔记。', action: filtering ? h('button', { className: 'kp-btn sm', onClick: () => { setSearch(''); setTag('全部'); } }, '清除筛选') : h('button', { className: 'kp-btn primary', onClick: onOpenImport }, h(Icon, { name: 'plus', size: 16 }), '添加资料') })));
    }

    function SelectionPopover({ selection, setSelection, docId, docTitle, notify, onCardsCreated, onSaveAiNote }) {
      const inputRef = useRef(null);
      const abortRef = useRef(null);
      const sel = selection;
      useEffect(() => { if (sel) { const t = setTimeout(() => inputRef.current?.focus(), 60); return () => clearTimeout(t); } }, [sel?.nonce]);
      useEffect(() => () => { try { abortRef.current?.abort(); } catch { /* ignore */ } }, []);

      function patch(nonce, changes) { setSelection((prev) => prev && prev.nonce === nonce ? { ...prev, ...changes } : prev); }
      async function runAsk(action, overrideQuestion) {
        if (!sel || sel.pending) return;
        const nonce = sel.nonce;
        try { abortRef.current?.abort(); } catch { /* ignore */ }
        const controller = new AbortController(); abortRef.current = controller;
        patch(nonce, { pending: true, answer: '', error: '', done: false, action, model: '' });
        try {
          const response = await fetch(API + '/ai/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body: JSON.stringify({ docId, quote: sel.quote, context: sel.context, action, question: overrideQuestion !== undefined ? overrideQuestion : sel.question }) });
          if (!response.ok) { let msg = `AI 请求失败（${response.status}）`; try { const e = await response.json(); msg = e.error || msg; } catch { /* ignore */ } throw new Error(msg); }
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '', answer = '';
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n'); buffer = lines.pop() || '';
            for (const line of lines) {
              if (!line.trim()) continue;
              let msg; try { msg = JSON.parse(line); } catch { continue; }
              if (msg.type === 'meta' && msg.model) patch(nonce, { model: msg.model });
              else if (msg.type === 'delta' && msg.text) { answer += msg.text; patch(nonce, { answer }); }
              else if (msg.type === 'error') throw new Error(msg.error || 'AI 回答失败');
            }
          }
          if (!answer.trim()) throw new Error('AI 没有返回内容，请重试。');
          patch(nonce, { pending: false, done: true });
        } catch (e) {
          if (e.name === 'AbortError') { patch(nonce, { pending: false }); return; }
          patch(nonce, { pending: false, error: e.message || 'AI 回答失败，请重试。' });
        }
      }
      async function makeCards() {
        if (!sel || sel.cardsBusy) return;
        const nonce = sel.nonce;
        patch(nonce, { cardsBusy: true, cardsError: '' });
        try {
          const { cards } = await api('/ai/cards', { body: { docId, quote: sel.quote, context: sel.context } });
          onCardsCreated(cards);
          patch(nonce, { cardsBusy: false, cardsDone: cards.length });
          notify(`已生成 ${cards.length} 张闪卡，稍后可在“练习”中复习`, 'success');
        } catch (e) { patch(nonce, { cardsBusy: false, cardsError: e.message }); }
      }
      if (!sel) return null;
      const isCjk = (sel.quote.match(/[\u3400-\u9fff]/g) || []).length > sel.quote.length * 0.15;
      const actionLabel = sel.action === 'explain' ? '解释' : sel.action === 'translate' ? '翻译' : sel.action === 'summarize' ? '要点总结' : '问 DSH';
      return h('div', { className: 'kp-sel-pop', style: { left: sel.x, top: sel.y }, onMouseDown: (e) => e.stopPropagation() },
        h('div', { className: 'kp-sel-quote' }, h('span', { style: { flex: 1 } }, `“${sel.quote.length > 150 ? sel.quote.slice(0, 150) + '…' : sel.quote}”`), h('button', { className: 'kp-iconbtn', style: { width: 22, height: 22, margin: -4 }, onClick: () => { try { abortRef.current?.abort(); } catch { /* ignore */ } setSelection(null); }, 'aria-label': '关闭问答浮窗' }, h(Icon, { name: 'close', size: 14 }))),
        h('div', { className: 'kp-sel-actions' },
          h('button', { className: 'kp-chipbtn', disabled: sel.pending, onClick: () => runAsk('explain') }, h(Icon, { name: 'lightbulb', size: 13 }), '解释一下'),
          h('button', { className: 'kp-chipbtn', disabled: sel.pending, onClick: () => runAsk('translate', isCjk ? '请把选中内容翻译成自然、准确的英文，保留关键术语。' : '请把选中内容翻译成自然、准确的简体中文，保留关键术语并附原文术语。') }, h(Icon, { name: 'translate', size: 13 }), '翻译'),
          h('button', { className: 'kp-chipbtn', disabled: sel.pending, onClick: () => runAsk('summarize') }, h(Icon, { name: 'list', size: 13 }), '提炼要点'),
          h('button', { className: 'kp-chipbtn', disabled: sel.cardsBusy, onClick: makeCards }, sel.cardsBusy ? h('span', { className: 'kp-spinner sm', style: { width: 11, height: 11 } }) : h(Icon, { name: 'cards', size: 13 }), sel.cardsBusy ? '生成中…' : sel.cardsDone ? `已生成 ${sel.cardsDone} 张` : '生成闪卡'),
          h('button', { className: 'kp-chipbtn', onClick: () => { onSaveAiNote('', sel.quote, true); } }, h(Icon, { name: 'note', size: 13 }), '摘录到笔记')),
        sel.cardsError ? h('div', { className: 'kp-errorbox', style: { margin: '3px 12px 8px' } }, sel.cardsError) : null,
        h('div', { className: 'kp-sel-inputrow' },
          h('input', { ref: inputRef, className: 'kp-input', placeholder: '就这段内容问 DSH，按 Enter 发送…', value: sel.question, disabled: sel.pending, onChange: (e) => patch(sel.nonce, { question: e.target.value }), onKeyDown: (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); const q = sel.question.trim(); runAsk('ask', q || '请解释这段内容，帮助我真正理解。'); } } }),
          h('button', { className: 'kp-btn primary', style: { padding: '8px 11px' }, disabled: sel.pending, onClick: () => { const q = sel.question.trim(); runAsk('ask', q || '请解释这段内容，帮助我真正理解。'); }, 'aria-label': '发送问题' }, sel.pending ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'send', size: 15 }))),
        (sel.pending || sel.answer || sel.error) ? h('div', { className: 'kp-sel-answer kp-scroll' },
          sel.error ? h('div', { className: 'kp-errorbox', style: { margin: 0 } }, sel.error) : null,
          sel.pending && !sel.answer ? h('div', { className: 'kp-row kp-muted', style: { fontSize: 12.5, padding: '4px 0' } }, h('span', { className: 'kp-spinner sm' }), 'DSH 正在阅读这段内容…') : null,
          sel.answer ? h(Markdown, { text: sel.answer }) : null,
          sel.pending && sel.answer ? h('span', { className: 'kp-pulse' }) : null) : null,
        h('div', { className: 'kp-sel-answer-foot' },
          h('span', { className: 'kp-ellipsis', title: docTitle }, `出处：《${docTitle}》${sel.idx >= 0 ? ` · 第 ${sel.idx + 1} 段` : ''}`),
          sel.answer && !sel.pending ? h('div', { className: 'kp-row', style: { gap: 6 } }, h('span', null, sel.model ? `DSH · ${sel.model}` : 'DSH'), h('button', { className: 'kp-chipbtn', disabled: sel.saved, onClick: async () => { try { await onSaveAiNote(sel.answer, sel.quote); patch(sel.nonce, { saved: true }); notify('回答已保存到笔记', 'success'); } catch { /* the error toast is shown by saveAiNote */ } } }, h(Icon, { name: sel.saved ? 'check' : 'note', size: 12 }), sel.saved ? '已保存' : '保存为笔记')) : h('span', null, 'AI 生成 · 请对照原文')));
    }

    function ReaderView({ docId, refresh, notify, onBack, reloadToken, onEnriched }) {
      const [data, setData] = useState(null);
      const [error, setError] = useState('');
      const [sideTab, setSideTab] = useState('notes');
      const [noteText, setNoteText] = useState('');
      const [noteQuote, setNoteQuote] = useState('');
      const [draftDirty, setDraftDirty] = useState(false);
      const [saving, setSaving] = useState(false);
      const [saveHint, setSaveHint] = useState('');
      const [autoPaused, setAutoPaused] = useState(false);
      const [leaving, setLeaving] = useState(false);
      const [selection, setSelection] = useState(null);
      const [editOpen, setEditOpen] = useState(false);
      const [editTitle, setEditTitle] = useState('');
      const [editTags, setEditTags] = useState('');
      const [editSummary, setEditSummary] = useState('');
      const [savingEdit, setSavingEdit] = useState(false);
      const articleRef = useRef(null);
      const noteStateRef = useRef({ text: '', quote: '', version: 0 });
      const noteSavingRef = useRef(false);
      const [localReload, setLocalReload] = useState(0);

      useEffect(() => {
        let cancelled = false;
        (async () => {
          try {
            const result = await api('/doc?id=' + encodeURIComponent(docId));
            if (cancelled) return;
            setData(result); setError('');
            refresh();
          } catch (e) { if (!cancelled) setError(e.message || '资料加载失败'); }
        })();
        return () => { cancelled = true; };
      }, [docId, reloadToken, localReload]);
      // If a manual re-enrich is still running on the server when the reader is
      // reopened, keep polling the document state until it settles.
      useEffect(() => {
        if (data?.doc?.aiStatus !== 'pending') return;
        const timer = setTimeout(() => setLocalReload((n) => n + 1), 1800);
        return () => clearTimeout(timer);
      }, [data?.doc?.aiStatus, data?.doc?.aiEnrichedAt, localReload]);
      useEffect(() => {
        setSelection(null); setSideTab('notes'); setSaveHint(''); setAutoPaused(false); setLeaving(false);
        let draft = null;
        try { draft = JSON.parse(localStorage.getItem(noteDraftKey(docId)) || 'null'); } catch { /* storage unavailable or invalid draft */ }
        const text = typeof draft?.text === 'string' ? draft.text : '';
        const quote = typeof draft?.quote === 'string' ? draft.quote : '';
        noteStateRef.current = { text, quote, version: noteStateRef.current.version + 1 };
        setNoteText(text); setNoteQuote(quote); setDraftDirty(!!text.trim());
        if (text.trim()) setSaveHint('已恢复上次未保存的草稿');
      }, [docId]);
      // Keep an unsaved draft in local storage so switching away from the reader
      // never silently discards what the learner just wrote.
      useEffect(() => {
        const key = noteDraftKey(docId);
        try {
          if (draftDirty && noteText.trim()) localStorage.setItem(key, JSON.stringify({ text: noteText, quote: noteQuote }));
          else if (!noteText.trim()) localStorage.removeItem(key);
        } catch { /* storage unavailable: in-memory save still works */ }
      }, [docId, noteText, noteQuote, draftDirty]);
      useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') setSelection(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, []);

      function updateDraftText(value) {
        noteStateRef.current = { ...noteStateRef.current, text: value, version: noteStateRef.current.version + 1 };
        setNoteText(value); setDraftDirty(!!value.trim()); setSaveHint(''); setAutoPaused(false);
      }
      function clearDraftQuote() {
        noteStateRef.current = { ...noteStateRef.current, quote: '', version: noteStateRef.current.version + 1 };
        setNoteQuote('');
      }
      async function saveNote(auto = false) {
        const draft = noteStateRef.current;
        const text = draft.text.trim();
        if (!text || noteSavingRef.current) return false;
        const version = draft.version;
        const quote = draft.quote || '';
        noteSavingRef.current = true;
        setSaving(true); setSaveHint('');
        try {
          const { note } = await api('/note', { body: { docId, quote, text, origin: 'user' } });
          setData((prev) => prev ? { ...prev, notes: [...prev.notes, note] } : prev);
          if (noteStateRef.current.version === version) {
            noteStateRef.current = { text: '', quote: '', version: version + 1 };
            setNoteText(''); setNoteQuote(''); setDraftDirty(false);
            try { localStorage.removeItem(noteDraftKey(docId)); } catch { /* ignore */ }
            setSaveHint(auto ? '已自动保存' : '已保存');
          } else {
            setSaveHint('较早的内容已保存，正在继续保存新草稿');
          }
          setAutoPaused(false); refresh(); return true;
        } catch (e) {
          // Do not retry forever against a failing endpoint. The draft remains
          // both in memory and local storage until the learner edits or retries.
          setAutoPaused(true);
          notify(e.message || '笔记保存失败，草稿已保留，请稍后点“保存”重试。', 'error');
          return false;
        } finally { noteSavingRef.current = false; setSaving(false); }
      }
      useEffect(() => {
        if (!draftDirty || !noteText.trim() || saving || autoPaused) return;
        const timer = setTimeout(() => { saveNote(true); }, 1400);
        return () => clearTimeout(timer);
      }, [noteText, draftDirty, saving, noteQuote, autoPaused]);

      async function handleBack() {
        if (leaving) return;
        if (noteSavingRef.current) { notify('笔记正在自动保存，请稍候再返回。'); return; }
        if (noteStateRef.current.text.trim()) {
          setLeaving(true);
          const saved = await saveNote(false);
          setLeaving(false);
          if (!saved) return;
        }
        onBack();
      }

      if (!data) {
        return h('div', { className: 'kp-reader', style: { background: 'var(--kp-bg)' } },
          h('div', { className: 'kp-reader-top' }, h('button', { className: 'kp-iconbtn', onClick: onBack }, h(Icon, { name: 'arrowLeft', size: 19 })), h('div', { className: 'kp-reader-heading' }, h('div', { className: 'kp-reader-title' }, error ? '无法打开资料' : '正在打开资料…'))),
          h('div', { className: 'kp-loading' }, error ? h('div', null, h('div', { className: 'kp-errorbox' }, error), h('button', { className: 'kp-btn', onClick: onBack }, '返回知识库')) : h('div', { className: 'kp-spinner' })));
      }
      const doc = data.doc;

      async function enrich() {
        if (doc.aiStatus === 'pending') return;
        setData((prev) => ({ ...prev, doc: { ...prev.doc, aiStatus: 'pending', aiError: null } }));
        try {
          const { doc: updated } = await api('/ai/enrich', { body: { id: docId } });
          // The enrich response carries metadata only; keep the already-loaded blocks/content.
          setData((prev) => ({ ...prev, doc: { ...prev.doc, ...updated } }));
          onEnriched?.();
          refresh();
          const deepBits = [(updated.deepStats?.imagesOCR || 0) ? `${updated.deepStats.imagesOCR} 张图片` : '', (updated.deepStats?.pagesOCR || 0) ? `${updated.deepStats.pagesOCR} 页 PDF` : ''].filter(Boolean);
          notify(deepBits.length ? `AI 已识别 ${deepBits.join('、')} 并整理摘要与标签` : 'AI 已更新摘要、标签与核心概念', 'success');
        } catch (e) {
          setData((prev) => ({ ...prev, doc: { ...prev.doc, aiStatus: 'error', aiError: e.message } }));
          onEnriched?.();
          notify(e.message || 'AI 整理失败', 'error');
        }
      }
      function onArticleMouseUp() {
        setTimeout(() => {
          const sel = window.getSelection();
          if (!sel || sel.isCollapsed) return;
          const quote = sel.toString().trim();
          if (quote.length < 3 || !articleRef.current) return;
          if (!articleRef.current.contains(sel.anchorNode) || !articleRef.current.contains(sel.focusNode)) return;
          let rect;
          try { rect = sel.getRangeAt(0).getBoundingClientRect(); } catch { return; }
          if (!rect || (rect.width === 0 && rect.height === 0)) return;
          let node = sel.anchorNode;
          if (node && node.nodeType !== 1) node = node.parentElement;
          const block = node?.closest?.('[data-kp-block]');
          const idx = block ? Number(block.getAttribute('data-kp-block')) : -1;
          const context = selectionContext(doc, idx, 4500);
          const width = Math.min(410, window.innerWidth - 22), height = 430;
          let x = Math.max(10, Math.min(window.innerWidth - width - 10, rect.left + Math.min(rect.width / 2, 80)));
          let y = rect.bottom + 9;
          if (y + height > window.innerHeight - 8) y = Math.max(8, rect.top - height - 8);
          setSelection({ nonce: Date.now() + Math.random(), quote: quote.slice(0, 4000), context, idx, x, y, question: '', answer: '', pending: false, done: false, error: '', model: '', action: 'ask', cardsBusy: false, cardsError: '', cardsDone: 0, saved: false });
        }, 0);
      }
      async function saveAiNote(text, quote, captureOnly = false) {
        if (captureOnly) {
          noteStateRef.current = { ...noteStateRef.current, quote, version: noteStateRef.current.version + 1 };
          setNoteQuote(quote); setSideTab('notes'); setSelection(null); setSaveHint('');
          setTimeout(() => document.querySelector('.kp-note-composer')?.focus(), 80);
          notify('已摘录到右侧笔记，写下你的理解吧'); return;
        }
        if (!text) return;
        try {
          const { note } = await api('/note', { body: { docId, quote: quote || '', text, origin: 'ai' } });
          setData((prev) => ({ ...prev, notes: [...prev.notes, note] })); setSideTab('notes'); refresh();
        } catch (e) { notify(e.message || '保存失败', 'error'); throw e; }
      }
      async function deleteNote(id) {
        if (!window.confirm('删除这条笔记吗？此操作无法撤销。')) return;
        try { await api('/note/delete', { body: { id } }); setData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) })); refresh(); } catch (e) { notify(e.message, 'error'); }
      }
      async function deleteCard(id) {
        if (!window.confirm('删除这张闪卡吗？')) return;
        try { await api('/card/delete', { body: { id } }); setData((prev) => ({ ...prev, cards: prev.cards.filter((c) => c.id !== id) })); refresh(); } catch (e) { notify(e.message, 'error'); }
      }
      function openEdit() { setEditTitle(doc.title); setEditTags((doc.tags || []).join('，')); setEditSummary(doc.summary || ''); setEditOpen(true); }
      async function saveEdit() {
        if (!editTitle.trim()) { notify('标题不能为空', 'error'); return; }
        setSavingEdit(true);
        try {
          const { doc: updated } = await api('/doc', { body: { id: docId, title: editTitle.trim(), tags: editTags, summary: editSummary.trim() } });
          // Metadata updates return a public doc without blocks; merge them into the reader copy.
          setData((prev) => ({ ...prev, doc: { ...prev.doc, ...updated } })); setEditOpen(false); refresh(); notify('资料信息已更新', 'success');
        } catch (e) { notify(e.message || '保存失败', 'error'); } finally { setSavingEdit(false); }
      }
      async function deleteDoc() {
        if (!window.confirm(`确定删除《${doc.title}》吗？\n相关的笔记和闪卡会一起删除，原始文件也会移除。检测历史会保留。`)) return;
        try {
          await api('/doc/delete', { body: { id: docId } });
          try { localStorage.removeItem(noteDraftKey(docId)); } catch { /* ignore */ }
          await refresh(); notify('资料已删除'); onBack();
        } catch (e) { notify(e.message || '删除失败', 'error'); }
      }
      const originalHref = doc.sourceType === 'url' ? doc.sourceUrl : doc.fileStored ? `${API}/file?id=${encodeURIComponent(doc.id)}` : null;
      const exportHref = `${API}/doc/export?id=${encodeURIComponent(doc.id)}`;
      const dueCount = data.cards.filter(isDueCard).length;

      return h('div', { className: 'kp-reader kp-anim' },
        h('div', { className: 'kp-reader-top' },
          h('button', { className: 'kp-iconbtn', onClick: handleBack, disabled: leaving, title: leaving ? '正在保存笔记…' : '返回知识库' }, leaving ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'arrowLeft', size: 19 })),
          h('div', { className: 'kp-reader-heading' },
            h('h1', { className: 'kp-reader-title', title: doc.title }, doc.title),
            h('div', { className: 'kp-reader-sub' },
              h('span', null, `${sourceLabel(doc)} · ${doc.readingMinutes || 1} 分钟阅读`),
              originalHref ? h('a', { href: originalHref, target: '_blank', rel: 'noreferrer', style: { color: 'var(--kp-accent)', textDecoration: 'none' } }, '打开原文 ↗') : null)),
          h('div', { className: 'kp-row', style: { gap: 6 } },
            h('button', { className: 'kp-btn sm soft', onClick: enrich, disabled: doc.aiStatus === 'pending', title: '由 DSH 重新整理摘要、标签和核心概念' }, doc.aiStatus === 'pending' ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'sparkles', size: 14 }), doc.aiStatus === 'pending' ? 'AI 整理中…' : doc.aiStatus === 'done' ? '重新 AI 整理' : 'AI 整理'),
            h('button', { className: 'kp-iconbtn', onClick: openEdit, title: '编辑标题、标签与摘要' }, h(Icon, { name: 'edit', size: 16 })),
            h('a', { className: 'kp-iconbtn', href: exportHref, download: '', title: '导出为 Markdown', style: { textDecoration: 'none' } }, h(Icon, { name: 'download', size: 16 })),
            h('button', { className: 'kp-iconbtn danger', onClick: deleteDoc, title: '删除资料' }, h(Icon, { name: 'trash', size: 16 })))),
        h('div', { className: 'kp-reader-body' },
          h('div', { className: 'kp-reader-scroll kp-scroll', id: 'kp-reader-scroll' },
            h('article', { className: 'kp-article', ref: articleRef, onMouseUp: onArticleMouseUp },
              h('h1', { className: 'kp-article-title' }, doc.title),
              h('div', { className: 'kp-article-meta' },
                h('span', { className: 'kp-chip accent' }, sourceLabel(doc)), (doc.tags || []).map((t) => h('span', { key: t, className: 'kp-chip outline' }, '# ', t)), h('span', null, `收藏于 ${shortTime(doc.createdAt).split(' ')[0]}`)),
              h('div', { className: 'kp-ai-summary' },
                h('div', { className: 'kp-ai-summary-head' }, doc.aiStatus === 'pending' ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'sparkles', size: 14 }), doc.aiStatus === 'pending' ? (doc.extraction?.needsVision ? 'DSH 正在识别图片、公式与版式…' : 'DSH 正在阅读并整理这份资料…') : 'AI 导读', doc.aiStatus === 'done' ? h('span', { className: 'kp-chip green', style: { marginLeft: 'auto', fontSize: 10.5 } }, '由 DSH 生成') : null),
                doc.aiStatus === 'pending' ? h('p', { className: 'kp-muted', style: { fontSize: 13 } }, doc.extraction?.needsVision ? '正在调用当前多模态模型的视觉能力，把图片、手写/扫描页与公式尽可能还原为可搜索的文字；通常需要十几秒到一分钟，你可以先阅读已有内容或离开页面稍后回来。' : '正在提炼摘要、主题标签和核心概念，通常需要几秒到十几秒。你可以先开始阅读原文。') : doc.aiStatus === 'error' ? h('div', null, h('p', { style: { color: 'var(--kp-red)' } }, doc.aiError || 'AI 整理失败，请重试。'), h('button', { className: 'kp-btn sm', onClick: enrich }, h(Icon, { name: 'refresh', size: 14 }), '重试 AI 整理')) : doc.summary ? h('div', null, h('p', null, doc.summary), (doc.concepts || []).length ? h('div', { className: 'kp-concepts' }, h('span', { className: 'kp-dim', style: { alignSelf: 'center' } }, '核心概念'), doc.concepts.map((c) => h('span', { key: c, className: 'kp-chip' }, c))) : null) : h('div', null, h('p', { className: 'kp-muted', style: { fontSize: 13 } }, '这份资料还没有 AI 摘要。点击下方按钮，让 DSH 自动提炼重点、主题标签与核心概念。'), h('button', { className: 'kp-btn sm soft', onClick: enrich }, h(Icon, { name: 'sparkles', size: 14 }), '生成 AI 导读'))),
              (doc.extraction?.fallback || doc.mathCount > 0 || doc.deepStats?.imagesOCR > 0 || doc.deepStats?.pagesOCR > 0 || doc.deepWarnings?.length) ? h('div', { className: 'kp-extraction-meta' },
                doc.extraction?.fallback ? h('span', { className: 'kp-chip accent', title: '直连、公开阅读服务、真实浏览器与 DSH 读取服务会依次自动尝试' }, h(Icon, { name: 'sparkles', size: 11 }), `已自动切换：${doc.extraction.label || '备用读取'}`) : null,
                doc.mathCount > 0 ? h('span', { className: 'kp-chip green' }, h(Icon, { name: 'check', size: 11 }), `${doc.mathCount} 处公式已排版`) : null,
                doc.deepStats?.imagesOCR > 0 ? h('span', { className: 'kp-chip accent' }, h(Icon, { name: 'sparkles', size: 11 }), `DSH 已识别 ${doc.deepStats.imagesOCR} 张图片`) : null,
                doc.deepStats?.pagesOCR > 0 ? h('span', { className: 'kp-chip accent' }, h(Icon, { name: 'sparkles', size: 11 }), `DSH 已识别 ${doc.deepStats.pagesOCR} 页 PDF`) : null,
                (doc.deepWarnings || []).length ? h('div', { className: 'kp-deep-warn' }, doc.deepWarnings[0], (doc.deepWarnings || []).length > 1 ? `（另有 ${doc.deepWarnings.length - 1} 条提示）` : '') : null) : null,
              (doc.content || '').length > 14000 ? h('div', { className: 'kp-dim', style: { fontSize: 12.5, lineHeight: 1.65, margin: '-6px 0 16px', padding: '8px 12px', borderRadius: 10, background: 'var(--kp-layer)' } }, `这篇资料约 ${Number(doc.content.length).toLocaleString()} 字。AI 导读只读取前 14,000 字，原文仍可完整阅读。`) : null,
              h('div', { className: 'kp-article-content' },
                doc.blocks.map((block, i) => {
                  const cls = block.type === 'li' ? 'kp-li' : block.type === 'quote' ? 'kp-quote' : block.type === 'code' ? 'kp-code' : null;
                  const isDerived = block.aiFrom === 'image';
                  const firstOfImage = isDerived && doc.blocks[i - 1]?.aiAssetId !== block.aiAssetId;
                  const badge = firstOfImage ? h('div', { className: 'kp-ai-origin' }, h(Icon, { name: 'sparkles', size: 11 }), 'DSH 图片转写') : null;
                  const blockClass = [cls, isDerived ? 'kp-derived' : ''].filter(Boolean).join(' ') || undefined;
                  if (block.type === 'image') return h('figure', { key: i, className: 'kp-article-figure', 'data-kp-block': i },
                    h('img', { src: `${API}/asset?doc=${encodeURIComponent(doc.id)}&id=${encodeURIComponent(block.assetId)}`, alt: block.alt || block.caption || '资料中的图片', loading: 'lazy' }),
                    block.caption || block.alt ? h('figcaption', null, h(Icon, { name: 'image', size: 13 }), h('span', null, block.caption || block.alt)) : null);
                  if (block.type === 'math') return h('div', { key: i, className: 'kp-block ' + (isDerived ? 'kp-derived' : ''), 'data-kp-block': i }, badge,
                    h('div', { className: 'kp-math-display', dangerouslySetInnerHTML: { __html: block.html } }));
                  if (block.type === 'h2' || block.type === 'h3') return h('div', { key: i, className: 'kp-block ' + (isDerived ? 'kp-derived' : ''), 'data-kp-block': i }, badge,
                    h(block.type, block.html ? { dangerouslySetInnerHTML: { __html: block.html } } : null, block.html ? undefined : block.text));
                  return h('div', { key: i, className: 'kp-block ' + (blockClass || ''), 'data-kp-block': i }, badge,
                    block.html ? h('div', { className: cls || undefined, dangerouslySetInnerHTML: { __html: block.html } }) : h('div', { className: cls || undefined }, block.text));
                })),
              h('div', { className: 'kp-dim', style: { marginTop: 28, paddingTop: 14, borderTop: '1px solid var(--kp-border)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } }, h('span', null, '选中任意段落，可以直接问 DSH、解释、翻译或生成闪卡'), h('span', null, '原文结束 · 内容来自导入的资料'))),
          ),
          h('aside', { className: 'kp-reader-side' },
            h('div', { className: 'kp-side-tabs' },
              h('button', { className: sideTab === 'notes' ? 'active' : '', onClick: () => setSideTab('notes') }, h(Icon, { name: 'note', size: 14 }), '我的笔记', data.notes.length ? h('span', { className: 'kp-chip', style: { padding: '0 5px', fontSize: 10 } }, data.notes.length) : null),
              h('button', { className: sideTab === 'cards' ? 'active' : '', onClick: () => setSideTab('cards') }, h(Icon, { name: 'cards', size: 14 }), '闪卡', data.cards.length ? h('span', { className: 'kp-chip', style: { padding: '0 5px', fontSize: 10 } }, data.cards.length) : null)),
            h('div', { className: 'kp-side-body kp-scroll' },
              sideTab === 'notes' ? h('div', null,
                h('div', { className: 'kp-card', style: { padding: 11, marginBottom: 13, boxShadow: 'none' } },
                  noteQuote ? h('div', { className: 'kp-note-quote', style: { display: 'flex', justifyContent: 'space-between', gap: 6 } }, h('span', null, `“${noteQuote.length > 90 ? noteQuote.slice(0, 90) + '…' : noteQuote}”`), h('button', { className: 'kp-iconbtn', style: { width: 18, height: 18, margin: -3 }, onClick: clearDraftQuote, title: '移除引用' }, h(Icon, { name: 'close', size: 12 }))) : null,
                  h('textarea', { className: 'kp-textarea kp-note-composer', style: { minHeight: 78, border: 0, padding: 0, boxShadow: 'none', background: 'transparent', fontSize: 13 }, placeholder: '写下你的理解、疑问或联想…\n离开页面前会保存草稿。', value: noteText, onChange: (e) => updateDraftText(e.target.value), onKeyDown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveNote(false); } } }),
                  h('div', { className: 'kp-between', style: { marginTop: 6 } }, h('span', { className: 'kp-dim' }, draftDirty ? (saving ? '正在保存…' : autoPaused ? '自动保存已暂停 · 草稿已保留' : '片刻后自动保存') : (saveHint || 'Ctrl + Enter 立即保存')), h('button', { className: 'kp-btn primary sm', disabled: !noteText.trim() || saving, onClick: () => saveNote(false) }, h(Icon, { name: 'check', size: 13 }), '保存'))),
                data.notes.length ? [...data.notes].reverse().map((note) => h('div', { key: note.id, className: 'kp-note-card' },
                  note.quote ? h('div', { className: 'kp-note-quote' }, `“${note.quote.length > 130 ? note.quote.slice(0, 130) + '…' : note.quote}”`) : null,
                  h(Markdown, { className: 'kp-note-text', text: note.text }),
                  h('div', { className: 'kp-note-foot' }, h('span', { className: 'kp-row', style: { gap: 5 } }, note.origin === 'ai' ? h('span', { className: 'kp-chip accent' }, 'AI 回答') : null, shortTime(note.createdAt)), h('button', { className: 'kp-iconbtn danger', style: { width: 24, height: 24 }, onClick: () => deleteNote(note.id), title: '删除笔记' }, h(Icon, { name: 'trash', size: 13 })))))
                  : h('div', { className: 'kp-side-empty' }, h(Icon, { name: 'note', size: 24, style: { display: 'block', margin: '0 auto 8px', opacity: .55 } }), '这里还没有笔记。', h('br'), '可以自己写，也可以在选中文字问完 DSH 后保存回答。'))
                : h('div', null,
                  h('div', { className: 'kp-between', style: { marginBottom: 11 } }, h('span', { className: 'kp-dim' }, `${data.cards.length} 张闪卡${dueCount ? ` · ${dueCount} 张到期` : ''}`), h('button', { className: 'kp-btn sm', onClick: () => { setSelection(null); notify('在正文中用鼠标选中一段文字，点击浮窗里的“生成闪卡”即可'); } }, h(Icon, { name: 'sparkles', size: 13 }), '如何生成')),
                  data.cards.length ? [...data.cards].reverse().map((card) => h('div', { key: card.id, className: 'kp-note-card' },
                    h('div', { className: 'kp-between', style: { marginBottom: 6 } }, h('span', { className: 'kp-chip ' + (card.kind === 'mistake' ? 'red' : isDueCard(card) ? 'green' : 'accent') }, card.kind === 'mistake' ? '错题闪卡' : '闪卡', isDueCard(card) ? ' · 现在到期' : ` · ${shortTime(card.fsrs?.due)}`), card.concept ? h('span', { className: 'kp-dim' }, card.concept) : null),
                    h('div', { style: { fontWeight: 650, fontSize: 12.8, lineHeight: 1.6 }, className: 'kp-note-text' }, card.front),
                    h('div', { className: 'kp-note-text kp-muted', style: { fontSize: 12, marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--kp-border)' } }, card.back),
                    h('div', { className: 'kp-note-foot' }, h('span', null, shortTime(card.createdAt)), h('button', { className: 'kp-iconbtn danger', style: { width: 24, height: 24 }, onClick: () => deleteCard(card.id), title: '删除闪卡' }, h(Icon, { name: 'trash', size: 13 })))))
                    : h('div', { className: 'kp-side-empty' }, h(Icon, { name: 'cards', size: 24, style: { display: 'block', margin: '0 auto 8px', opacity: .55 } }), '还没有闪卡。', h('br'), '选中正文里的一段话，让 AI 帮你把它变成一张能主动回忆的闪卡。')))),
        selection ? h(SelectionPopover, { selection, setSelection, docId, docTitle: doc.title, notify, onCardsCreated: (cards) => { setData((prev) => ({ ...prev, cards: [...prev.cards, ...cards] })); refresh(); }, onSaveAiNote: saveAiNote }) : null,
        editOpen ? h(Modal, { title: '编辑资料信息', subtitle: '手动修改后，AI 重新整理时会保留你的标题与标签。', onClose: () => setEditOpen(false),
          footer: [h('button', { key: 'c', className: 'kp-btn', onClick: () => setEditOpen(false), disabled: savingEdit }, '取消'), h('button', { key: 's', className: 'kp-btn primary', onClick: saveEdit, disabled: savingEdit }, savingEdit ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'check', size: 15 }), '保存修改')] },
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '标题'), h('input', { className: 'kp-input', value: editTitle, onChange: (e) => setEditTitle(e.target.value), autoFocus: true })),
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '标签（用逗号或空格分隔，最多 6 个）'), h('input', { className: 'kp-input', value: editTags, onChange: (e) => setEditTags(e.target.value), placeholder: '例如：深度学习，数学基础' })),
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '摘要'), h('textarea', { className: 'kp-textarea', value: editSummary, onChange: (e) => setEditSummary(e.target.value), placeholder: '这份资料讲了什么？' }))) : null));
    }

    function TaskModal({ snap, initialDate, task, onClose, refresh, notify }) {
      const [title, setTitle] = useState(task?.title || '');
      const [date, setDate] = useState(task?.date || initialDate || todayStr());
      const [time, setTime] = useState(task?.time || '');
      const [minutes, setMinutes] = useState(task?.minutes || 30);
      const [kind, setKind] = useState(task?.kind || 'read');
      const [reason, setReason] = useState(task?.reason || '');
      const [docId, setDocId] = useState(task?.docId || '');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      async function submit() {
        if (busy) return;
        if (!title.trim()) { setError('给这项任务起个具体的名字吧。'); return; }
        if (!date) { setError('请选择日期。'); return; }
        setBusy(true); setError('');
        try {
          await api('/task', { body: { ...(task ? { id: task.id } : {}), title: title.trim(), date, time, minutes: Number(minutes) || 30, kind, reason: reason.trim(), docId: docId || null } });
          await refresh(); notify(task ? '任务已更新' : '任务已添加到日历', 'success'); onClose();
        } catch (e) { setError(e.message || '保存失败'); setBusy(false); }
      }
      return h(Modal, { title: task ? '编辑学习安排' : '添加一项学习安排', subtitle: '拆得小一点、具体一点，会更容易开始。', onClose: busy ? () => {} : onClose,
        footer: [h('button', { key: 'c', className: 'kp-btn', onClick: onClose, disabled: busy }, '取消'), h('button', { key: 's', className: 'kp-btn primary', onClick: submit, disabled: busy }, busy ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'check', size: 15 }), task ? '保存修改' : '添加安排')] },
        error ? h('div', { className: 'kp-errorbox' }, error) : null,
        h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '要做什么'), h('input', { className: 'kp-input', autoFocus: true, placeholder: '例如：读完《深度学习笔记》第 2 节并整理 3 条笔记', value: title, onChange: (e) => setTitle(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') submit(); }, maxLength: 140 })),
        h('div', { className: 'kp-form-grid' },
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '日期'), h('input', { className: 'kp-input', type: 'date', value: date, onChange: (e) => setDate(e.target.value) })),
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '时间（可选）'), h('input', { className: 'kp-input', type: 'time', value: time, onChange: (e) => setTime(e.target.value) }))),
        h('div', { className: 'kp-form-grid' },
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '预计时长'), h('select', { className: 'kp-select', value: minutes, onChange: (e) => setMinutes(Number(e.target.value)) }, [15, 25, 30, 45, 60, 90, 120].map((m) => h('option', { key: m, value: m }, minutesText(m))))),
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '类型'), h('select', { className: 'kp-select', value: kind, onChange: (e) => setKind(e.target.value) }, [['read', '阅读 / 学习'], ['review', '复习'], ['practice', '练习 / 检测'], ['other', '其他']].map(([v, l]) => h('option', { key: v, value: v }, l))))),
        snap.documents.length ? h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '关联资料（可选）'), h('select', { className: 'kp-select', value: docId, onChange: (e) => setDocId(e.target.value) }, h('option', { value: '' }, '不关联具体资料'), snap.documents.map((d) => h('option', { key: d.id, value: d.id }, d.title)))) : null,
        h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '为什么安排它？（可选）'), h('input', { className: 'kp-input', placeholder: '例如：先弄懂这个概念，后面的内容会更容易', value: reason, onChange: (e) => setReason(e.target.value), maxLength: 300 })));
    }

    function PlanModal({ startDate, days: initialDays, snap, onClose, refresh, notify, onApplied }) {
      const [start, setStart] = useState(startDate || todayStr());
      const [days, setDays] = useState(initialDays || 7);
      const [goal, setGoal] = useState('');
      const [pending, setPending] = useState(false);
      const [applying, setApplying] = useState(false);
      const [plan, setPlan] = useState(null);
      const [tasks, setTasks] = useState([]);
      const [error, setError] = useState('');
      const presets = ['每天最多 60 分钟，先复习到期与薄弱内容，再推进新资料，任务量适中。', '每天 30 分钟，最近比较忙，请只排最重要、最容易坚持的任务。', '这周想集中巩固并准备一次检测，多安排练习和错题复习，并留出休息时间。'];
      async function generate() {
        if (pending) return;
        setPending(true); setError(''); setPlan(null);
        try {
          const result = await api('/ai/plan', { body: { startDate: start, days: Number(days), goal: goal.trim() || presets[0] } });
          setPlan(result.plan); setTasks(result.plan.tasks || []);
        } catch (e) { setError(e.message || 'AI 排程失败，请重试。'); }
        finally { setPending(false); }
      }
      async function apply() {
        if (!tasks.length || applying) return;
        setApplying(true); setError('');
        try {
          const result = await api('/plan/apply', { body: { tasks } });
          await refresh(); notify(`已把 ${result.tasks.length} 项安排加入日历`, 'success'); onApplied(result.planId, result.tasks.length); onClose();
        } catch (e) { setError(e.message || '应用计划失败'); setApplying(false); }
      }
      const groups = useMemo(() => { const map = new Map(); for (const [i, t] of tasks.entries()) { if (!map.has(t.date)) map.set(t.date, []); map.get(t.date).push({ ...t, _i: i }); } return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, items]) => [date, items.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))]); }, [tasks]);
      return h(Modal, { title: 'AI 学习规划师', subtitle: '结合你的资料、到期闪卡、错题与近期检测，排出一份可调整、可撤销的计划。', onClose: pending || applying ? () => {} : onClose, size: 'wide',
        footer: plan ? [h('button', { key: 're', className: 'kp-btn', onClick: generate, disabled: pending || applying }, h(Icon, { name: 'refresh', size: 14 }), '重新生成'), h('button', { key: 'cancel', className: 'kp-btn', onClick: onClose, disabled: applying }, '暂不应用'), h('button', { key: 'apply', className: 'kp-btn primary', onClick: apply, disabled: !tasks.length || applying }, applying ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'check', size: 15 }), applying ? '正在加入日历…' : `应用到日历（${tasks.length} 项）`)]
          : [h('button', { key: 'cancel', className: 'kp-btn', onClick: onClose, disabled: pending }, '取消'), h('button', { key: 'go', className: 'kp-btn primary', onClick: generate, disabled: pending }, pending ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'sparkles', size: 15 }), pending ? 'AI 正在规划…' : '生成学习计划')] },
        error ? h('div', { className: 'kp-errorbox' }, error) : null,
        !plan ? h('div', null,
          h('div', { className: 'kp-form-grid', style: { gridTemplateColumns: '1fr 150px' } },
            h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '从哪一天开始'), h('input', { className: 'kp-input', type: 'date', value: start, onChange: (e) => setStart(e.target.value), disabled: pending })),
            h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '规划天数'), h('select', { className: 'kp-select', value: days, onChange: (e) => setDays(Number(e.target.value)), disabled: pending }, [3, 5, 7, 10, 14].map((d) => h('option', { key: d, value: d }, `未来 ${d} 天`))))),
          h('div', { className: 'kp-field' }, h('label', { className: 'kp-label' }, '你的学习目标与节奏'), h('textarea', { className: 'kp-textarea', style: { minHeight: 92 }, value: goal, onChange: (e) => setGoal(e.target.value), placeholder: presets[0], disabled: pending, maxLength: 1000 })),
          h('div', { className: 'kp-wrapflex', style: { marginTop: -4, marginBottom: 12 } }, presets.map((p, i) => h('button', { key: i, type: 'button', className: 'kp-chipbtn', disabled: pending, style: { whiteSpace: 'normal', textAlign: 'left', height: 'auto', padding: '6px 10px' }, onClick: () => setGoal(p) }, i === 0 ? '均衡推进' : i === 1 ? '轻量坚持' : '考前巩固'))),
          h('div', { className: 'kp-format-note' }, pending ? 'DSH 正在阅读你的知识库与学习状态，思考一份合适的节奏，通常需要 10–30 秒，请稍候…' : 'AI 只会在你点击“应用到日历”后写入安排。应用后可随时在日历里编辑、拖动或删除；也可以一键撤销本次新增的未完成任务。'))
          : h('div', null,
            h('div', { className: 'kp-plan-coach' }, h('span', { className: 'kp-ai-badge' }, h(Icon, { name: 'sparkles', size: 13 }), '学习教练'), h('p', { style: { margin: '7px 0 0' } }, plan.coach || '保持自己的节奏，一次只做好一件小事。')),
            tasks.length ? h('div', { className: 'kp-plan-preview' }, groups.map(([date, items]) => h('div', { key: date, className: 'kp-plan-day' },
              h('div', { className: 'kp-plan-date' }, h('strong', null, formatDay(date)), h('span', null, date === todayStr() ? '今天' : weekdayOf(date)), h('span', { className: 'kp-dim' }, items.reduce((n, t) => n + (Number(t.minutes) || 0), 0), ' 分钟')),
              items.map((t) => h('div', { key: t._i, className: 'kp-plan-item' },
                h('div', { className: 'kp-plan-time' }, t.time || '—'),
                h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 650, fontSize: 13 } }, t.title), h('div', { className: 'kp-task-meta' }, h('span', { className: 'kp-chip ' + (t.kind === 'review' ? 'green' : t.kind === 'practice' ? 'accent' : 'amber') }, ({ read: '阅读', review: '复习', practice: '练习', other: '其他' })[t.kind] || '任务'), h('span', null, minutesText(t.minutes)), t.reason ? h('span', { style: { flexBasis: '100%' }, title: t.reason }, t.reason) : null)),
                h('button', { className: 'kp-iconbtn', title: '移除这一项', onClick: () => setTasks((prev) => prev.filter((_, i) => i !== t._i)) }, h(Icon, { name: 'close', size: 14 })))))))
              : h('div', { className: 'kp-dim', style: { padding: 16 } }, '所有安排都已移除，可以重新生成或关闭。'),
            h('div', { className: 'kp-dim', style: { fontSize: 12, marginTop: 10 } }, '这是 AI 的初稿，不是命令。你可以移除不合适的任务，或应用后在日历里继续调整。')));
    }

    function CalendarView({ snap, refresh, notify, onOpenDoc, intent, clearIntent }) {
      const now = new Date();
      const [year, setYear] = useState(now.getFullYear());
      const [month, setMonth] = useState(now.getMonth());
      const [selectedDate, setSelectedDate] = useState(todayStr());
      const [dragOver, setDragOver] = useState(null);
      const [taskModal, setTaskModal] = useState(null);
      const [planOpen, setPlanOpen] = useState(false);
      const [busyTask, setBusyTask] = useState(null);
      const [postponing, setPostponing] = useState(false);
      const [lastPlan, setLastPlan] = useState(null);
      const today = todayStr();
      const overdue = snap.tasks.filter(isOverdue);

      useEffect(() => {
        if (intent?.type === 'add') setTaskModal({ date: intent.date || todayStr(), task: null });
        clearIntent?.();
      }, [intent?.nonce]);

      const cells = useMemo(() => {
        const first = new Date(year, month, 1);
        const offset = (first.getDay() + 6) % 7;
        return Array.from({ length: 42 }, (_, i) => { const d = new Date(year, month, i - offset + 1); return { date: toDateStr(d), day: d.getDate(), inMonth: d.getMonth() === month }; });
      }, [year, month]);
      const byDate = useMemo(() => { const map = new Map(); for (const t of snap.tasks) { if (!map.has(t.date)) map.set(t.date, []); map.get(t.date).push(t); } for (const list of map.values()) list.sort((a, b) => String(a.time || '99:99').localeCompare(String(b.time || '99:99')) || String(a.createdAt).localeCompare(String(b.createdAt))); return map; }, [snap.tasks]);
      const monthPrefix = `${year}-${pad2(month + 1)}-`;
      const monthTasks = snap.tasks.filter((t) => t.date.startsWith(monthPrefix));
      const monthDone = monthTasks.filter((t) => t.status === 'done').length;
      const selectedTasks = byDate.get(selectedDate) || [];

      function moveMonth(delta) {
        let m = month + delta, y = year;
        if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
        // Keep the side panel and every "add task" entry in the same month the
        // learner is looking at. Preserve the day number where possible.
        const day = Math.min(Number(String(selectedDate).slice(8, 10)) || 1, new Date(y, m + 1, 0).getDate());
        setYear(y); setMonth(m); setSelectedDate(toDateStr(new Date(y, m, day)));
      }
      function goToday() { const d = new Date(); setYear(d.getFullYear()); setMonth(d.getMonth()); setSelectedDate(todayStr()); }
      function pickDate(date) { setSelectedDate(date); const d = parseDate(date); if (d.getMonth() !== month || d.getFullYear() !== year) { setYear(d.getFullYear()); setMonth(d.getMonth()); } }
      async function dropOn(date, e) {
        e.preventDefault(); setDragOver(null);
        const id = e.dataTransfer?.getData('text/plain') || '';
        const task = snap.tasks.find((t) => t.id === id);
        if (!task || task.date === date) { setSelectedDate(date); return; }
        try { await api('/task', { body: { id, date } }); await refresh(); setSelectedDate(date); const d = parseDate(date); if (d.getMonth() !== month || d.getFullYear() !== year) { setYear(d.getFullYear()); setMonth(d.getMonth()); } notify(`已把“${task.title}”改期到 ${formatDay(date)}`); }
        catch (err) { notify(err.message || '改期失败', 'error'); }
      }
      async function toggleTask(id) {
        setBusyTask(id);
        try { const { task } = await api('/task/toggle', { body: { id } }); await refresh(); if (task.status === 'done') notify('完成一项，给自己一点肯定'); }
        catch (e) { notify(e.message || '操作失败', 'error'); } finally { setBusyTask(null); }
      }
      async function deleteTask(task) {
        if (!window.confirm(`删除任务“${task.title}”吗？`)) return;
        try { await api('/task/delete', { body: { id: task.id } }); await refresh(); notify('任务已删除'); } catch (e) { notify(e.message || '删除失败', 'error'); }
      }
      async function postponeAll() {
        if (!overdue.length || postponing) return;
        setPostponing(true);
        try { const { moved } = await api('/task/postpone', { body: { toDate: today } }); await refresh(); notify(`已将 ${moved} 项逾期任务顺延到今天`); }
        catch (e) { notify(e.message || '顺延失败', 'error'); } finally { setPostponing(false); }
      }
      async function undoPlan() {
        if (!lastPlan) return;
        try { const { removed } = await api('/plan/undo', { body: { planId: lastPlan.planId } }); await refresh(); setLastPlan(null); notify(`已撤销这次 AI 安排（移除 ${removed} 项未完成任务）`); }
        catch (e) { notify(e.message || '撤销失败', 'error'); }
      }

      return h('div', { className: 'kp-wrap kp-anim' },
        h('div', { className: 'kp-title-row' },
          h('div', null, h('h1', { className: 'kp-page-title' }, '学习日历'), h('p', { className: 'kp-page-sub' }, '把计划放进时间里，留一点空白，也留一点坚持。')),
          h('div', { className: 'kp-row' },
            h('button', { className: 'kp-btn soft lg', onClick: () => setPlanOpen(true) }, h(Icon, { name: 'sparkles', size: 16 }), 'AI 帮我安排'),
            h('button', { className: 'kp-btn primary lg', onClick: () => setTaskModal({ date: selectedDate, task: null }) }, h(Icon, { name: 'plus', size: 17 }), '添加任务'))),
        lastPlan ? h('div', { className: 'kp-alert', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } },
          h('span', null, h(Icon, { name: 'sparkles', size: 14, style: { verticalAlign: '-2px', marginRight: 5 } }), `刚添加了 ${lastPlan.count} 项 AI 安排。不满意可以一键撤销；已开始的任务会保留。`),
          h('button', { className: 'kp-btn sm', onClick: undoPlan }, h(Icon, { name: 'refresh', size: 13 }), '撤销这次安排')) : null,
        overdue.length ? h('div', { className: 'kp-alert', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } },
          h('span', null, h(Icon, { name: 'info', size: 14, style: { verticalAlign: '-2px', marginRight: 5 } }), `有 ${overdue.length} 项任务已逾期。没关系，把没完成的顺延到今天，重新出发。`),
          h('button', { className: 'kp-btn sm', onClick: postponeAll, disabled: postponing }, postponing ? h('span', { className: 'kp-spinner sm' }) : h(Icon, { name: 'calendar', size: 13 }), postponing ? '处理中…' : '全部顺延到今天')) : null,
        h('div', { className: 'kp-cal-layout' },
          h('div', { className: 'kp-card kp-cal-card' },
            h('div', { className: 'kp-cal-top' },
              h('div', { className: 'kp-cal-month' }, `${year} 年 ${month + 1} 月`),
              h('span', { className: 'kp-dim' }, `本月 ${monthTasks.length} 项 · 已完成 ${monthDone} 项`),
              h('div', { className: 'kp-row', style: { marginLeft: 'auto', gap: 4 } },
                h('button', { className: 'kp-btn sm', onClick: goToday }, '今天'),
                h('button', { className: 'kp-iconbtn', onClick: () => moveMonth(-1), title: '上个月' }, h(Icon, { name: 'chevronLeft', size: 18 })),
                h('button', { className: 'kp-iconbtn', onClick: () => moveMonth(1), title: '下个月' }, h(Icon, { name: 'chevronRight', size: 18 })))),
            h('div', { className: 'kp-cal-week' }, ['一', '二', '三', '四', '五', '六', '日'].map((d) => h('span', { key: d }, d))),
            h('div', { className: 'kp-cal-grid' }, cells.map((cell) => {
              const list = byDate.get(cell.date) || [];
              return h('div', { key: cell.date, className: 'kp-cal-cell ' + (cell.inMonth ? '' : 'other ') + (cell.date === selectedDate ? 'selected ' : '') + (cell.date === today ? 'today ' : '') + (dragOver === cell.date ? 'drag' : ''), onClick: () => pickDate(cell.date), onDoubleClick: () => { pickDate(cell.date); setTaskModal({ date: cell.date, task: null }); }, onDragOver: (e) => { e.preventDefault(); if (dragOver !== cell.date) setDragOver(cell.date); }, onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver((prev) => prev === cell.date ? null : prev); }, onDrop: (e) => dropOn(cell.date, e) },
                h('div', { className: 'kp-between', style: { marginBottom: 1 } }, h('span', { className: 'kp-cal-date' }, cell.day), cell.date === today ? h('span', { className: 'kp-dim', style: { fontSize: 9.5, paddingRight: 3 } }, '今天') : null),
                list.slice(0, 2).map((task) => h('div', { key: task.id, className: 'kp-cal-task ' + task.kind + (task.status === 'done' ? ' done' : '') + (isOverdue(task) ? ' overdue' : ''), draggable: true, title: `${task.title}${task.time ? ` · ${task.time}` : ''} · ${minutesText(task.minutes)}${task.status === 'done' ? ' · 已完成' : ''}`, onClick: (e) => { e.stopPropagation(); pickDate(cell.date); }, onDoubleClick: (e) => { e.stopPropagation(); pickDate(cell.date); setTaskModal({ date: cell.date, task }); }, onDragStart: (e) => { e.stopPropagation(); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', task.id); }, onDragEnd: () => setDragOver(null) }, `${task.time ? task.time + ' ' : ''}${task.title}`)),
                list.length > 2 ? h('div', { className: 'kp-cal-more' }, `还有 ${list.length - 2} 项…`) : null);
            })),
            h('div', { className: 'kp-dim', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 10, paddingTop: 9, borderTop: '1px solid var(--kp-border)' } },
              h('span', null, '提示：拖拽任务到另一天即可改期；双击空白日期可快速添加。'),
              h('div', { className: 'kp-row', style: { gap: 12, flexWrap: 'wrap' } }, [['read', '阅读'], ['review', '复习'], ['practice', '练习'], ['other', '其他']].map(([k, l]) => h('span', { key: k, className: 'kp-row', style: { gap: 4 } }, h('span', { className: 'kp-kind-dot ' + k, style: { marginTop: 0 } }), l))))),
          h('aside', { className: 'kp-card kp-day-panel' },
            h('div', { className: 'kp-between', style: { alignItems: 'flex-start', marginBottom: 12 } },
              h('div', null, h('h2', { className: 'kp-day-panel-date' }, selectedDate === today ? '今天' : formatDay(selectedDate)), h('div', { className: 'kp-day-panel-sub' }, `${weekdayOf(selectedDate)} · ${selectedTasks.length} 项安排${selectedDate === today ? ` · ${formatDay(selectedDate)}` : ''}`)),
              h('button', { className: 'kp-iconbtn', style: { background: 'var(--kp-layer2)' }, title: '在这一天添加任务', onClick: () => setTaskModal({ date: selectedDate, task: null }) }, h(Icon, { name: 'plus', size: 17 }))),
            selectedTasks.length ? h('div', null, selectedTasks.map((task) => h('div', { key: task.id, className: 'kp-day-task', draggable: true, onDragStart: (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', task.id); }, onDragEnd: () => setDragOver(null) },
              h('button', { className: 'kp-check ' + (task.status === 'done' ? 'done' : ''), onClick: () => toggleTask(task.id), disabled: busyTask === task.id, 'aria-label': task.status === 'done' ? '标记为未完成' : '标记完成' }, busyTask === task.id ? h('span', { className: 'kp-spinner sm', style: { width: 11, height: 11 } }) : h(Icon, { name: 'check', size: 12, strokeWidth: 2.5 })),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { className: 'kp-task-title ' + (task.status === 'done' ? 'done' : ''), style: { fontSize: 13 } }, task.title),
                h('div', { className: 'kp-task-meta' }, h('span', { className: 'kp-chip ' + (task.kind === 'review' ? 'green' : task.kind === 'practice' ? 'accent' : 'amber'), style: { fontSize: 10.5, padding: '1px 7px' } }, ({ read: '阅读', review: '复习', practice: '练习', other: '其他' })[task.kind] || '任务'), task.time ? h('span', null, task.time) : null, h('span', null, minutesText(task.minutes)), task.source === 'ai' ? h('span', null, 'AI 安排') : null, isOverdue(task) ? h('span', { style: { color: 'var(--kp-red)' } }, '已逾期') : null),
                task.reason ? h('div', { className: 'kp-dim', style: { marginTop: 4, lineHeight: 1.55 } }, task.reason) : null,
                h('div', { className: 'kp-row', style: { gap: 2, marginTop: 5, marginLeft: -6 } },
                  task.docId && snap.documents.some((d) => d.id === task.docId) ? h('button', { className: 'kp-chipbtn', style: { border: 0, padding: '3px 6px' }, onClick: () => onOpenDoc(task.docId) }, h(Icon, { name: 'book', size: 12 }), '打开资料') : null,
                  h('button', { className: 'kp-iconbtn', style: { width: 25, height: 25 }, title: '编辑任务', onClick: () => setTaskModal({ date: task.date, task }) }, h(Icon, { name: 'edit', size: 13 })),
                  h('button', { className: 'kp-iconbtn danger', style: { width: 25, height: 25 }, title: '删除任务', onClick: () => deleteTask(task) }, h(Icon, { name: 'trash', size: 13 })))),
              h('span', { className: 'kp-kind-dot ' + task.kind }))))
              : h(EmptyState, { icon: 'sun', title: selectedDate === today ? '今天还没有安排' : '这一天还是一张白纸', desc: '可以添加一项小任务，或者点击“AI 帮我安排”，让学习教练根据你的资料和进度排一份计划。', action: h('div', { className: 'kp-row', style: { justifyContent: 'center' } }, h('button', { className: 'kp-btn primary sm', onClick: () => setTaskModal({ date: selectedDate, task: null }) }, h(Icon, { name: 'plus', size: 14 }), '添加任务'), h('button', { className: 'kp-btn soft sm', onClick: () => setPlanOpen(true) }, h(Icon, { name: 'sparkles', size: 14 }), 'AI 安排')) }),
            h('div', { className: 'kp-coach', style: { marginTop: 14, marginBottom: 0 } }, h('div', { style: { fontWeight: 700, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 } }, h(Icon, { name: 'lightbulb', size: 14 }), '保持节奏的小提醒'), '每天安排 1–3 件真正重要的事就够了。完成比排满更重要，留白也是计划的一部分。'))),
        taskModal ? h(TaskModal, { snap, initialDate: taskModal.date, task: taskModal.task, onClose: () => setTaskModal(null), refresh, notify }) : null,
        planOpen ? h(PlanModal, { startDate: selectedDate < today ? today : selectedDate, snap, onClose: () => setPlanOpen(false), refresh, notify, onApplied: (planId, count) => { setLastPlan({ planId, count }); } }) : null);
    }

    function FlashcardReview({ cards, onExit, onChanged, notify }) {
      const [queue] = useState(cards);
      const [idx, setIdx] = useState(0);
      const [revealed, setRevealed] = useState(false);
      const [busy, setBusy] = useState(false);
      const [stats, setStats] = useState({ again: 0, hard: 0, good: 0, easy: 0 });
      const [done, setDone] = useState(!cards.length);
      const card = queue[idx];
      const grades = [['again', '忘记', '1 分钟后再见'], ['hard', '有点难', '缩短间隔'], ['good', '记得', '正常推后'], ['easy', '很简单', '拉长间隔']];
      async function rate(rating) {
        if (busy || !card) return;
        setBusy(true);
        try {
          await api('/card/review', { body: { id: card.id, rating } });
          setStats((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));
          onChanged();
          if (idx + 1 >= queue.length) setDone(true);
          else { setIdx(idx + 1); setRevealed(false); }
        } catch (e) { notify(e.message || '复习进度保存失败', 'error'); }
        finally { setBusy(false); }
      }
      if (done) {
        const total = stats.again + stats.hard + stats.good + stats.easy;
        return h('div', { className: 'kp-quiz-shell kp-anim' },
          h('div', { className: 'kp-quiz-top' }, h('button', { className: 'kp-btn sm', onClick: onExit }, h(Icon, { name: 'arrowLeft', size: 15 }), '返回练习')),
          h('div', { className: 'kp-card kp-result-hero' },
            h('div', { style: { width: 72, height: 72, borderRadius: 24, margin: '0 auto 14px', display: 'grid', placeItems: 'center', background: 'color-mix(in srgb,var(--kp-green) 12%,transparent)', color: 'var(--kp-green)' } }, h(Icon, { name: 'check', size: 34, strokeWidth: 2.2 })),
            h('h1', { className: 'kp-page-title', style: { fontSize: 23 } }, total ? '这一轮复习完成了' : '现在没有需要复习的闪卡'),
            h('p', { className: 'kp-page-sub', style: { maxWidth: 500, margin: '8px auto 20px' } }, total ? '每一次主动回忆，都在把知识从“见过”变成“会用”。下次复习时间已经根据你的熟悉程度自动排好。' : '闪卡会根据记忆曲线，在快要忘记的时候提醒你回来复习。'),
            total ? h('div', { className: 'kp-wrapflex', style: { justifyContent: 'center', marginBottom: 20 } }, [['again', '忘记', 'red'], ['hard', '有点难', 'amber'], ['good', '记得', 'green'], ['easy', '很简单', 'accent']].map(([k, l, c]) => h('div', { key: k, className: 'kp-chip ' + c, style: { fontSize: 13, padding: '7px 13px' } }, `${l} ${stats[k]} 张`))) : null,
            h('button', { className: 'kp-btn primary lg', onClick: onExit }, '完成，返回练习')),
          h('div', { className: 'kp-dim', style: { textAlign: 'center', marginTop: 14 } }, '小提示：想生成更多闪卡？在资料阅读页选中一段话，点击浮窗里的“生成闪卡”。'));
      }
      const progress = Math.round((idx / queue.length) * 100);
      return h('div', { className: 'kp-quiz-shell kp-anim', style: { maxWidth: 760 } },
        h('div', { className: 'kp-quiz-top' },
          h('button', { className: 'kp-btn sm', onClick: onExit }, h(Icon, { name: 'arrowLeft', size: 15 }), '退出复习'),
          h('div', { className: 'kp-progress' }, h('div', { style: { width: `${progress}%` } })),
          h('span', { className: 'kp-dim', style: { whiteSpace: 'nowrap' } }, `${idx + 1} / ${queue.length}`)),
        h('div', { className: 'kp-flashcard' },
          h('div', { className: 'kp-card kp-flash-card', role: 'button', tabIndex: 0, onClick: () => !busy && setRevealed((v) => !v), onKeyDown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!busy) setRevealed((v) => !v); } }, 'aria-label': revealed ? '点击收起答案' : '点击翻面查看答案' },
            h('div', { className: 'kp-between', style: { width: '100%' } }, h('span', { className: 'kp-flash-label' }, revealed ? '答案' : '问题'), h('div', { className: 'kp-row', style: { gap: 5 } }, card.docId && cards[0].docId === card.docId ? null : null, h('span', { className: 'kp-chip outline' }, card.kind === 'mistake' ? '错题闪卡' : '闪卡'))),
            h('div', { className: 'kp-flash-front' }, card.front),
            revealed ? h('div', { className: 'kp-flash-back' }, h(Markdown, { text: card.back })) : h('div', { className: 'kp-dim', style: { marginTop: 4 } }, h(Icon, { name: 'refresh', size: 15, style: { verticalAlign: '-3px', marginRight: 5 } }), '先在心里想一遍，再点击卡片查看答案'),
            card.concept ? h('div', { className: 'kp-chip accent' }, '# ', card.concept) : null),
          !revealed ? h('div', { className: 'kp-dim', style: { textAlign: 'center', marginTop: 14 } }, '主动回忆比反复阅读更有效。不要急着翻面。')
            : h('div', { onClick: (e) => e.stopPropagation() }, h('div', { className: 'kp-dim', style: { textAlign: 'center', marginTop: 14 } }, '这次回忆得怎么样？诚实评价，系统会安排合适的下次复习时间。'), h('div', { className: 'kp-grade-row' }, grades.map(([k, l, hint]) => h('button', { key: k, className: 'kp-grade ' + k, disabled: busy, onClick: () => rate(k) }, busy ? h('span', { className: 'kp-spinner sm', style: { width: 11, height: 11 } }) : h('span', { style: { fontWeight: 700, fontSize: 13.5, opacity: 1 } }, l), h('span', null, hint)))))));
    }

    function QuizRunner({ quiz, onExit, onReport, notify }) {
      const [index, setIndex] = useState(0);
      const [answers, setAnswers] = useState({});
      const [feedback, setFeedback] = useState(null);
      const [busy, setBusy] = useState(false);
      const [finalReport, setFinalReport] = useState(null);
      const total = quiz.questions.length;
      const question = quiz.questions[index];
      const isExam = quiz.mode === 'exam';
      const value = answers[index];
      const answeredCount = Object.values(answers).filter((v) => v !== undefined && v !== null && String(v).trim() !== '').length;
      const progress = Math.round((isExam ? answeredCount : (index + (feedback ? 1 : 0))) / Math.max(1, total) * 100);

      async function submitAnswer(qIndex, raw) {
        if (busy) return;
        setBusy(true);
        try {
          const res = await api('/quiz/answer', { body: { quizId: quiz.id, index: qIndex, answer: raw } });
          setFeedback(res.result);
          if (res.completed && res.report) setFinalReport(res.report);
        } catch (e) { notify(e.message || '提交答案失败', 'error'); } finally { setBusy(false); }
      }
      function chooseOption(oi) {
        if (feedback || busy) return;
        const next = { ...answers, [index]: oi };
        setAnswers(next);
        if (!isExam) submitAnswer(index, oi);
      }
      function submitShort() {
        const raw = value === undefined ? '' : String(value).trim();
        if (!raw) { notify('先写下你的答案，再提交看看掌握得怎么样。', 'error'); return; }
        submitAnswer(index, raw);
      }
      function nextQuestion() {
        if (index + 1 >= total) {
          if (finalReport) { onReport(finalReport); return; }
          notify('整套检测还没有完成，请稍候。', 'error'); return;
        }
        setIndex(index + 1); setFeedback(null);
      }
      async function nextExam() {
        const raw = answers[index];
        if (question.type === 'choice' && (raw === undefined || raw === null)) { notify('请选择一个选项，再进入下一题。', 'error'); return; }
        if (question.type === 'short' && !String(raw || '').trim()) { notify('请先写下你的答案，再进入下一题。', 'error'); return; }
        if (index + 1 < total) { setIndex(index + 1); return; }
        const missing = quiz.questions.findIndex((q, i) => { const a = answers[i]; return q.type === 'choice' ? (a === undefined || a === null) : !String(a || '').trim(); });
        if (missing >= 0) { setIndex(missing); notify(`第 ${missing + 1} 题还没有作答，补上后再交卷吧。`, 'error'); return; }
        if (!window.confirm('确认交卷吗？交卷后会统一批改，不能再修改答案。')) return;
        setBusy(true);
        try { const res = await api('/quiz/submit', { body: { quizId: quiz.id, answers } }); onReport(res.report); }
        catch (e) { notify(e.message || '交卷失败，请重试。', 'error'); setBusy(false); }
      }
      function previousExam() { if (index > 0 && !busy) setIndex(index - 1); }
      function requestExit() {
        if (busy) return;
        const hasProgress = isExam ? answeredCount > 0 : (index > 0 || !!feedback || Object.keys(answers).length > 0);
        if (hasProgress && !window.confirm(isExam ? '确定退出本次考试吗？当前答案不会提交。' : '确定退出本次检测吗？本次进度不会生成报告。')) return;
        onExit();
      }
      const optionLetter = (i) => String.fromCharCode(65 + i);
      const correctText = feedback?.correctAnswerText || '';
      const cardHeader = h('div', { className: 'kp-between', style: { flexWrap: 'wrap', gap: 8 } },
        h('div', { className: 'kp-row', style: { gap: 6, flexWrap: 'wrap' } },
          h('span', { className: 'kp-chip accent' }, question.type === 'choice' ? '单项选择' : '简答'),
          question.concept ? h('span', { className: 'kp-chip' }, '# ', question.concept) : null,
          h('span', { className: 'kp-chip ' + (isExam ? 'amber' : 'green') }, isExam ? '考试模式' : '练习模式')),
        h('span', { className: 'kp-dim' }, `第 ${index + 1} / ${total} 题`));
      return h('div', { className: 'kp-quiz-shell kp-anim' },
        h('div', { className: 'kp-quiz-top' },
          h('button', { className: 'kp-btn sm', onClick: requestExit, disabled: busy, title: '返回练习首页' }, h(Icon, { name: 'arrowLeft', size: 15 }), '退出'),
          h('div', { className: 'kp-progress' }, h('div', { style: { width: `${progress}%` } })),
          h('span', { className: 'kp-dim', style: { whiteSpace: 'nowrap' } }, isExam ? `已答 ${answeredCount} / ${total}` : `${Math.min(total, index + (feedback ? 1 : 0))} / ${total}`)),
        h('div', { className: 'kp-card kp-question-card' },
          cardHeader,
          h('div', { className: 'kp-question-text' }, question.question),
          question.type === 'choice' ? h('div', null, question.options.map((opt, oi) => {
            const selected = value === oi;
            let cls = 'kp-option' + (selected ? ' selected' : '');
            if (feedback) {
              const isRight = opt === correctText;
              const isWrongPick = selected && !feedback.correct && !isRight;
              cls = 'kp-option' + (isRight ? ' correct' : isWrongPick ? ' wrong' : selected ? ' selected' : '');
            }
            return h('button', { key: oi, type: 'button', className: cls, disabled: busy || (!!feedback && !isExam), onClick: () => chooseOption(oi) },
              h('span', { className: 'kp-option-key' }, optionLetter(oi)), h('span', null, opt));
          })) : h('div', null,
            h('textarea', { className: 'kp-textarea', style: { minHeight: 145, fontSize: 14.5, lineHeight: 1.75 }, placeholder: '试着用自己的话回答，写出关键点即可。AI 会根据参考答案评价你的理解，不需要逐字一致。', value: value || '', onChange: (e) => { if (!feedback && !busy) setAnswers({ ...answers, [index]: e.target.value }); }, disabled: busy || !!feedback, maxLength: 3000 }),
            h('div', { className: 'kp-dim', style: { marginTop: 6, textAlign: 'right' } }, `${String(value || '').length} / 3000`)),
          busy && !isExam ? h('div', { className: 'kp-row kp-muted', style: { marginTop: 14, fontSize: 12.5 } }, h('span', { className: 'kp-spinner sm' }), question.type === 'short' ? 'DSH 正在阅读你的答案并评分…' : '正在判定…') : null,
          feedback ? h('div', { className: 'kp-feedback ' + (feedback.correct ? '' : 'bad') },
            h('div', { className: 'kp-feedback-title' }, h(Icon, { name: feedback.correct ? 'check' : 'lightbulb', size: 16 }), question.type === 'short' ? (feedback.correct ? '回答通过' : '还需要巩固') + ` · 得分 ${Math.round((feedback.score || 0) * 100)}%` : feedback.correct ? '回答正确，做得很好！' : '这次没有选对，弄懂它就是进步'),
            feedback.feedback ? h('div', { style: { marginBottom: 4 } }, feedback.feedback) : null,
            feedback.correct ? null : h('div', null, h('strong', null, '正确答案：'), feedback.correctAnswerText),
            feedback.explanation ? h('div', { style: { marginTop: 5 } }, h('strong', null, '解析：'), feedback.explanation) : null,
            !feedback.correct ? h('div', { style: { marginTop: 6, fontSize: 12, opacity: .85, display: 'flex', gap: 5, alignItems: 'center' } }, h(Icon, { name: 'cards', size: 13 }), '这道题已自动加入错题闪卡，明天会提醒你复习。') : null) : null),
        h('div', { className: 'kp-between', style: { marginTop: 15, gap: 10 } },
          h('div', null, isExam && index > 0 ? h('button', { className: 'kp-btn', onClick: previousExam, disabled: busy }, h(Icon, { name: 'arrowLeft', size: 15 }), '上一题') : null),
          h('div', { className: 'kp-row' },
            !isExam && question.type === 'short' && !feedback ? h('button', { className: 'kp-btn primary lg', onClick: submitShort, disabled: busy }, busy ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'send', size: 15 }), '提交答案') : null,
            !isExam && feedback ? h('button', { className: 'kp-btn primary lg', onClick: nextQuestion }, index + 1 >= total ? '查看学习报告' : '下一题', h(Icon, { name: 'arrowRight', size: 16 })) : null,
            isExam && index + 1 < total ? h('button', { className: 'kp-btn primary lg', onClick: nextExam, disabled: busy }, '下一题', h(Icon, { name: 'arrowRight', size: 16 })) : null,
            isExam && index + 1 >= total ? h('button', { className: 'kp-btn primary lg', onClick: nextExam, disabled: busy }, busy ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'check', size: 16 }), busy ? '正在批改…' : '交卷并查看报告') : null)),
        h('div', { className: 'kp-dim', style: { textAlign: 'center', marginTop: 14 } }, isExam ? '考试模式下不会立即显示答案，交卷后统一批改。简答题由 AI 对照参考答案评分。' : question.type === 'choice' ? '选择后立即查看反馈。做错的题会自动收进错题闪卡。' : '简答题没有唯一措辞，AI 会按关键点与理解程度评分。'));
    }

    function QuizReport({ report, onExit, onRetry, notify }) {
      const total = report.total || report.results.length;
      const score = Math.max(0, Math.min(100, Number(report.score) || 0));
      const tone = score >= 80 ? '' : score >= 60 ? 'mid' : 'low';
      const ringColor = score >= 80 ? '#18a36b' : score >= 60 ? '#e59a16' : '#e5484d';
      const C = 2 * Math.PI * 54;
      const headline = score >= 85 ? '掌握得很扎实！' : score >= 70 ? '基础不错，再巩固一下会更好' : score >= 60 ? '已经掌握了大半，重点看看错题' : '别灰心，这正是发现薄弱点的好机会';
      const difficultyText = { easy: '基础', medium: '中等', hard: '较难' };
      return h('div', { className: 'kp-result kp-anim' },
        h('div', { className: 'kp-row', style: { marginBottom: 14 } }, h('button', { className: 'kp-btn sm', onClick: onExit }, h(Icon, { name: 'arrowLeft', size: 15 }), '返回练习')),
        h('div', { className: 'kp-card kp-result-hero' },
          h('div', { className: 'kp-ring' },
            h('svg', { width: 128, height: 128, viewBox: '0 0 128 128' }, h('circle', { cx: 64, cy: 64, r: 54, fill: 'none', stroke: 'var(--kp-layer2)', strokeWidth: 11 }), h('circle', { cx: 64, cy: 64, r: 54, fill: 'none', stroke: ringColor, strokeWidth: 11, strokeLinecap: 'round', strokeDasharray: C, strokeDashoffset: C * (1 - score / 100), style: { transition: 'stroke-dashoffset .6s ease' } })),
            h('div', { className: 'kp-ring-label' }, h('span', { className: 'kp-ring-num', style: { color: ringColor } }, score), h('span', { className: 'kp-dim' }, '分'))),
          h('h1', { className: 'kp-page-title', style: { fontSize: 23 } }, headline),
          h('p', { className: 'kp-page-sub', style: { marginTop: 6 } }, `${report.title || '学习检测'} · ${report.mode === 'exam' ? '考试模式' : '练习模式'} · ${report.correctCount ?? 0}/${total} 题通过`),
          h('div', { className: 'kp-wrapflex', style: { justifyContent: 'center', marginTop: 15 } },
            h('button', { className: 'kp-btn primary', onClick: onExit }, h(Icon, { name: 'target', size: 15 }), '回到练习'),
            onRetry ? h('button', { className: 'kp-btn', onClick: onRetry }, h(Icon, { name: 'refresh', size: 15 }), '换一组再测') : null)),
        h('div', { className: 'kp-between', style: { margin: '22px 2px 11px' } },
          h('h2', { className: 'kp-section-title' }, h(Icon, { name: 'list', size: 17, style: { color: 'var(--kp-accent)' } }), '逐题回顾与解析'),
          h('span', { className: 'kp-dim' }, '答错的题已自动加入错题闪卡')),
        report.results.map((r) => {
          const userAnswerText = r.type === 'choice' ? (Number.isInteger(Number(r.userAnswer)) && r.userAnswer !== null ? r.options?.[Number(r.userAnswer)] ?? String(r.userAnswer) : '未作答') : (r.userAnswer || '未作答');
          return h('div', { key: r.index, className: 'kp-result-item' },
            h('div', { className: 'kp-between', style: { alignItems: 'flex-start', gap: 10, marginBottom: 8 } },
              h('div', { className: 'kp-row', style: { gap: 6, flexWrap: 'wrap' } }, h('span', { className: 'kp-chip ' + (r.correct ? 'green' : 'red') }, h(Icon, { name: r.correct ? 'check' : 'close', size: 12 }), r.correct ? '正确' : '待巩固'), r.type === 'short' ? h('span', { className: 'kp-chip amber' }, `得分 ${Math.round((r.score || 0) * 100)}%`) : null, h('span', { className: 'kp-chip outline' }, `第 ${r.index + 1} 题`), r.concept ? h('span', { className: 'kp-chip accent' }, '# ', r.concept) : null, r.difficulty ? h('span', { className: 'kp-chip' }, difficultyText[r.difficulty] || r.difficulty) : null),
              r.type === 'short' ? h('span', { className: 'kp-dim' }, '简答题 · AI 评分') : h('span', { className: 'kp-dim' }, '单项选择')),
            h('div', { style: { fontSize: 14.5, fontWeight: 650, lineHeight: 1.65, marginBottom: 10, whiteSpace: 'pre-wrap' } }, r.question),
            r.options?.length ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 } }, r.options.map((opt, oi) => { const isCorrect = opt === r.correctAnswerText; const isUser = opt === userAnswerText; return h('div', { key: oi, style: { fontSize: 12.5, padding: '6px 9px', borderRadius: 8, display: 'flex', gap: 7, alignItems: 'flex-start', background: isCorrect ? 'color-mix(in srgb,var(--kp-green) 9%,transparent)' : isUser && !isCorrect ? 'color-mix(in srgb,var(--kp-red) 8%,transparent)' : 'var(--kp-layer)', color: isCorrect ? 'var(--kp-green)' : isUser && !isCorrect ? 'var(--kp-red)' : 'var(--kp-text2)' } }, h('strong', null, String.fromCharCode(65 + oi)), h('span', { style: { flex: 1 } }, opt), isCorrect ? h('span', null, '正确答案') : isUser ? h('span', null, '你的选择') : null); })) : null,
            h('div', { style: { fontSize: 12.5, lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', background: 'var(--kp-layer)', borderRadius: 10 } },
              h('div', null, h('strong', null, '你的作答：'), h('span', { style: { whiteSpace: 'pre-wrap' } }, userAnswerText)),
              r.correct ? null : h('div', { style: { color: 'var(--kp-text)' } }, h('strong', null, '参考答案：'), h('span', { style: { whiteSpace: 'pre-wrap' } }, r.correctAnswerText)),
              r.feedback && r.type === 'short' ? h('div', { style: { opacity: .9 } }, h('strong', null, 'AI 点评：'), r.feedback) : null,
              r.explanation ? h('div', { style: { whiteSpace: 'pre-wrap' } }, h('strong', null, '解析：'), r.explanation) : null));
        }),
        h('div', { className: 'kp-card', style: { padding: 16, marginTop: 16, display: 'flex', gap: 10, alignItems: 'center', background: 'color-mix(in srgb,var(--kp-accent) 4%,var(--kp-bg))' } },
          h(Icon, { name: 'lightbulb', size: 18, style: { color: 'var(--kp-accent)' } }),
          h('div', { style: { fontSize: 12.5, color: 'var(--kp-text2)', lineHeight: 1.7 } }, '检测不是给自己打分，而是找到下一步最值得学的地方。建议先复习标红的题，再回到资料里重读相关段落。', h('button', { className: 'kp-chipbtn', style: { marginLeft: 8 }, onClick: () => { onExit(); notify('在“资料”里打开相关文档，选中不懂的段落可以直接问 DSH。'); } }, '去知识库复习'))));
    }

    function PracticeView({ snap, refresh, notify, intent, clearIntent }) {
      const [screen, setScreen] = useState('hub');
      const [flashQueue, setFlashQueue] = useState(null);
      const [quiz, setQuiz] = useState(null);
      const [report, setReport] = useState(null);
      const [scope, setScope] = useState(snap.documents.length ? 'doc' : 'all');
      const [docId, setDocId] = useState(snap.documents[0]?.id || '');
      const [count, setCount] = useState(5);
      const [quizMode, setQuizMode] = useState('practice');
      const [difficulty, setDifficulty] = useState('auto');
      const [generating, setGenerating] = useState(false);
      const scopeTouchedRef = useRef(false);
      const dueCards = snap.cards.filter(isDueCard);
      const mistakes = snap.cards.filter((c) => c.kind === 'mistake');
      const history = [...snap.quizzes].filter((q) => q.submittedAt).sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt))).slice(0, 8);

      useEffect(() => {
        if (!intent) return;
        if (intent.type === 'cards') {
          const due = snap.cards.filter(isDueCard);
          if (due.length) { setFlashQueue(due); setScreen('cards'); }
          else notify('现在没有到期闪卡。可以导入资料后在阅读时选中文字生成闪卡，或做一组检测来检验自己。');
        }
        clearIntent?.();
      }, [intent?.nonce]);
      useEffect(() => {
        if (snap.documents.length && !snap.documents.some((d) => d.id === docId)) setDocId(snap.documents[0].id);
        if (!snap.documents.length && scope === 'doc') setScope('all');
        else if (!scopeTouchedRef.current && snap.documents.length && scope === 'all') setScope('doc');
      }, [snap.documents.length, snap.documents[0]?.id]);

      function startCards() {
        const due = snap.cards.filter(isDueCard);
        if (!due.length) { notify('现在没有到期闪卡，间隔一段时间再来复习效果更好。'); return; }
        setFlashQueue(due); setScreen('cards');
      }
      async function generateQuiz() {
        if (generating) return;
        if (scope === 'doc' && !snap.documents.some((d) => d.id === docId)) { notify('请先选择一份要检测的资料。', 'error'); return; }
        if (scope === 'mistakes' && !mistakes.length) { notify('还没有错题。先做一次检测，错题会自动进入这里。', 'error'); return; }
        setGenerating(true);
        try {
          const { quiz: made } = await api('/ai/quiz', { body: { scope, count: Number(count), mode: quizMode, difficulty, ...(scope === 'doc' ? { docId } : {}) } });
          setQuiz(made); setReport(null); setScreen('quiz'); refresh();
        } catch (e) { notify(e.message || '出题失败，请重试。', 'error'); }
        finally { setGenerating(false); }
      }
      async function openHistory(item) {
        try { const { report: rep } = await api('/quiz/report?id=' + encodeURIComponent(item.id)); setReport(rep); setScreen('report'); }
        catch (e) { notify(e.message || '无法加载这份报告', 'error'); }
      }
      function hub() { setScreen('hub'); setQuiz(null); setFlashQueue(null); refresh(); }

      if (screen === 'cards' && flashQueue) return h(FlashcardReview, { cards: flashQueue, onExit: () => { setFlashQueue(null); setScreen('hub'); refresh(); }, onChanged: refresh, notify });
      if (screen === 'quiz' && quiz) return h(QuizRunner, { quiz, onExit: () => { setQuiz(null); setScreen('hub'); refresh(); }, onReport: (rep) => { setQuiz(null); setReport(rep); setScreen('report'); refresh(); }, notify });
      if (screen === 'report' && report) return h(QuizReport, { report, onExit: hub, onRetry: () => { setReport(null); setScreen('hub'); }, notify });

      return h('div', { className: 'kp-wrap kp-anim' },
        h('div', { className: 'kp-title-row' },
          h('div', null, h('h1', { className: 'kp-page-title' }, '练习与检测'), h('p', { className: 'kp-page-sub' }, '用主动回忆代替反复看书。练习、考试与闪卡，都会根据你的表现动态调整。')),
          h('div', { className: 'kp-row kp-dim' }, h(Icon, { name: 'brain', size: 15, style: { color: 'var(--kp-accent)' } }), '间隔重复 · 智能出题 · 错题回收')),
        h('div', { className: 'kp-practice-grid' },
          h('div', { className: 'kp-card kp-action-card' },
            h('div', { className: 'kp-row', style: { alignItems: 'flex-start', gap: 13, marginBottom: 4 } },
              h('div', { className: 'kp-action-icon', style: { marginBottom: 0, flex: '0 0 auto' } }, h(Icon, { name: 'target', size: 21 })),
              h('div', null, h('h2', { className: 'kp-action-title' }, '生成一组检测'), h('p', { className: 'kp-action-desc', style: { marginBottom: 0 } }, '从你正在学的内容出题：选择题即时反馈，简答题由 AI 对照要点评分。答错的题会自动成为错题闪卡。'))),
            h('div', { style: { height: 1, background: 'var(--kp-border)', margin: '15px 0' } }),
            h('div', { className: 'kp-formrow' },
              h('div', null, h('label', { className: 'kp-label' }, '检测范围'), h('select', { className: 'kp-select', value: scope, onChange: (e) => { scopeTouchedRef.current = true; setScope(e.target.value); }, disabled: generating }, snap.documents.length ? h('option', { value: 'doc' }, '指定一份资料') : null, h('option', { value: 'all' }, '综合检测（多份资料）'), h('option', { value: 'mistakes' }, `错题重练（${mistakes.length} 张）`))),
              h('div', null, h('label', { className: 'kp-label' }, '题目数量'), h('select', { className: 'kp-select', value: count, onChange: (e) => setCount(Number(e.target.value)), disabled: generating }, [3, 5, 8, 10].map((n) => h('option', { key: n, value: n }, `${n} 道题`))))),
            scope === 'doc' ? h('div', { className: 'kp-field', style: { marginTop: 13 } }, h('label', { className: 'kp-label' }, '选择资料'), h('select', { className: 'kp-select', value: docId, onChange: (e) => setDocId(e.target.value), disabled: generating }, snap.documents.map((d) => h('option', { key: d.id, value: d.id }, d.title)))) : null,
            h('div', { className: 'kp-field', style: { marginTop: 13 } },
              h('label', { className: 'kp-label' }, '模式与难度'),
              h('div', { className: 'kp-row', style: { flexWrap: 'wrap', gap: 9 } },
            h('div', { className: 'kp-seg' }, h('button', { className: quizMode === 'practice' ? 'active' : '', onClick: () => setQuizMode('practice'), disabled: generating }, h(Icon, { name: 'lightbulb', size: 13 }), '练习模式'), h('button', { className: quizMode === 'exam' ? 'active' : '', onClick: () => setQuizMode('exam'), disabled: generating }, h(Icon, { name: 'book', size: 13 }), '考试模式')),
                h('select', { className: 'kp-select', style: { width: 132 }, value: difficulty, onChange: (e) => setDifficulty(e.target.value), disabled: generating }, [['auto', '智能难度'], ['easy', '基础巩固'], ['medium', '标准应用'], ['hard', '进阶挑战']].map(([v, l]) => h('option', { key: v, value: v }, l))))),
            h('div', { className: 'kp-alert', style: { marginTop: 14, marginBottom: 14 } },
              h('div', { style: { fontWeight: 650, marginBottom: 2 } }, quizMode === 'exam' ? '考试模式：交卷后统一批改，可回看修改答案' : '练习模式：每题提交后立即看到答案与解析'),
              h('div', null, '出题通常需要 10–30 秒。题目由 DSH 当前模型生成，可能偶有偏差，请以资料原文为准。')),
            h('button', { className: 'kp-btn primary lg', style: { width: '100%' }, onClick: generateQuiz, disabled: generating }, generating ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'sparkles', size: 17 }), generating ? 'DSH 正在阅读并出题，请稍候…' : '生成检测题'),
            h('div', { className: 'kp-dim', style: { marginTop: 11, textAlign: 'center' } }, '没有唯一答案的简答题会按关键要点评分，不必逐字照抄。'),
            h('div', { className: 'kp-dim', style: { marginTop: 7, textAlign: 'center', fontSize: 11.5, lineHeight: 1.65 } }, '长资料只取开头部分出题：单篇约 1.1 万字；综合检测每篇约 2,500 字、最多 8 篇。原文仍可完整阅读。')),
          h('div', null,
            h('div', { className: 'kp-card kp-action-card' },
              h('div', { className: 'kp-between', style: { alignItems: 'flex-start' } },
                h('div', null, h('div', { className: 'kp-action-icon green' }, h(Icon, { name: 'cards', size: 21 })), h('h2', { className: 'kp-action-title' }, '闪卡复习'), h('p', { className: 'kp-action-desc' }, '基于间隔重复算法，在快要忘记时复习。回忆得越吃力，下次见面的间隔越短。')),
                dueCards.length ? h('div', { style: { textAlign: 'center', background: 'color-mix(in srgb,var(--kp-green) 9%,transparent)', color: 'var(--kp-green)', borderRadius: 14, padding: '9px 12px', minWidth: 68 } }, h('div', { style: { fontSize: 24, fontWeight: 760, lineHeight: 1.1 } }, dueCards.length), h('div', { style: { fontSize: 10.5 } }, '张已到期')) : null),
              h('div', { className: 'kp-wrapflex', style: { marginBottom: 13 } }, h('span', { className: 'kp-chip green' }, '现在可复习 ', dueCards.length, ' 张'), h('span', { className: 'kp-chip' }, '全部闪卡 ', snap.cards.length, ' 张'), h('span', { className: 'kp-chip amber' }, '错题 ', mistakes.length, ' 张')),
              h('button', { className: 'kp-btn ' + (dueCards.length ? 'primary' : ''), style: { width: '100%' }, onClick: startCards, disabled: !dueCards.length }, h(Icon, { name: 'play', size: 15 }), dueCards.length ? `开始复习 ${dueCards.length} 张到期闪卡` : '目前没有到期闪卡'),
              h('div', { className: 'kp-dim', style: { marginTop: 10, lineHeight: 1.65 } }, '还没有闪卡？打开任意资料，选中一段重要的话，点击浮窗里的“生成闪卡”，AI 会提炼成问答卡片。')),
            h('div', { className: 'kp-card kp-action-card', style: { marginTop: 15 } },
              h('div', { className: 'kp-between', style: { marginBottom: 4 } }, h('h2', { className: 'kp-action-title', style: { fontSize: 15 } }, h(Icon, { name: 'clock', size: 16, style: { verticalAlign: '-3px', marginRight: 6, color: 'var(--kp-text3)' } }), '检测记录'), history.length ? h('span', { className: 'kp-dim' }, `最近 ${history.length} 次`) : null),
              history.length ? h('div', { style: { marginTop: 6 } }, history.map((q) => h('div', { key: q.id, className: 'kp-history-row', onClick: () => openHistory(q), title: '点击查看完整报告与解析' },
                h('div', { className: 'kp-scoreball ' + (q.score >= 80 ? '' : q.score >= 60 ? 'mid' : 'low') }, q.score),
                h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { className: 'kp-ellipsis', style: { fontSize: 12.5, fontWeight: 650 } }, q.title), h('div', { className: 'kp-dim', style: { marginTop: 2 } }, `${shortTime(q.submittedAt)} · ${q.total} 题 · ${q.mode === 'exam' ? '考试' : '练习'}`)),
                h(Icon, { name: 'chevronRight', size: 15, style: { color: 'var(--kp-text3)' } }))))
                : h(EmptyState, { icon: 'target', title: '还没有检测记录', desc: '做完第一组题后，这里会保存成绩与逐题解析，方便你回看进步。' })))));
    }

    const SEARCH_SUGGESTIONS = [
      { icon: 'brain', tone: '', text: '我想成为 AI 产品经理，需要哪些核心能力？推荐值得读的入门文章、课程和博客。' },
      { icon: 'play', tone: 'purple', text: '找一些 Transformer 注意力机制的可视化讲解视频，最好适合初学者。' },
      { icon: 'book', tone: 'green', text: '帮我找 2026 年大模型推理加速方面值得读的论文和解读。' },
      { icon: 'lightbulb', tone: 'amber', text: '我想系统入门 RAG，请推荐权威文档、教程和学习路线。' },
    ];
    const SEARCH_STAGES = [
      ['plan', '理解问题，规划搜索方向'],
      ['search', '联网搜索相关资料'],
      ['read', '阅读最相关的网页'],
      ['answer', '综合来源，整理带引用的回答'],
    ];
    const SEARCH_KIND_LABELS = { video: '视频', paper: '论文', code: '代码', docs: '文档', article: '文章', web: '网页' };

    function searchKindLabel(kind) { return SEARCH_KIND_LABELS[kind] || '网页'; }
    function searchSiteOf(source) {
      if (source?.site) return source.site;
      try { return new URL(source.url).hostname.replace(/^www\./, ''); } catch { return ''; }
    }
    function searchDate(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    function SearchComposer({ value, onChange, onSubmit, onStop, busy, mode, onModeChange, textareaRef, placeholder, hint }) {
      useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 160) + 'px';
      }, [value]);
      function onKeyDown(e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (!busy && value.trim()) onSubmit();
        }
      }
      return h('div', { className: 'kp-search-compose' },
        h('textarea', {
          ref: textareaRef, value, rows: 1, onChange: (e) => onChange(e.target.value), onKeyDown,
          placeholder: placeholder || '搜索或提问任何你想学的内容…', 'aria-label': '搜索或提问任何你想学的内容',
          spellCheck: false, maxLength: 1000,
        }),
        h('div', { className: 'kp-search-compose-foot' },
          h('div', { className: 'kp-search-modes', role: 'group', 'aria-label': '搜索模式' },
            [['smart', 'sparkles', '智能搜索'], ['quick', 'search', '快速搜索']].map(([key, icon, label]) => h('button', {
              key, type: 'button', className: 'kp-search-mode ' + (mode === key ? 'active' : ''), disabled: busy,
              title: key === 'smart' ? '多个搜索角度，阅读最相关的网页后给你有来源的回答' : '一次搜索，快速直达结果',
              'aria-pressed': mode === key, onClick: () => onModeChange(key),
            }, h(Icon, { name: icon, size: 12 }), label))),
          h('button', {
            className: 'kp-search-send' + (busy ? ' stop' : ''), type: 'button', onClick: busy ? onStop : onSubmit,
            disabled: !busy && !value.trim(), 'aria-label': busy ? '停止本次搜索' : '发送搜索问题',
            title: busy ? '停止本次搜索' : '发送（Enter）',
          }, busy ? h('span', { style: { width: 11, height: 11, borderRadius: 2, background: '#fff', display: 'block' } }) : h(Icon, { name: 'arrowRight', size: 18, style: { transform: 'rotate(-90deg)' } }))),
        hint ? h('div', { className: 'kp-search-hint' }, hint) : null);
    }

    function SearchProgress({ message }) {
      if (message.status === 'done') {
        return h('div', { className: 'kp-search-progress collapsed' },
          h('div', { className: 'kp-search-progressline' }, h(Icon, { name: 'check', size: 13, style: { color: 'var(--kp-green)' } }),
            `${message.queries?.length || 1} 个搜索方向 · ${message.readCount ? `已精读 ${message.readCount} 个来源` : '基于搜索摘要'} · 共 ${message.sources?.length || 0} 个链接`));
      }
      if (message.status !== 'working') return null;
      const current = Math.max(0, SEARCH_STAGES.findIndex(([key]) => key === (message.stage || 'plan')));
      return h('div', { className: 'kp-search-progress' },
        h('div', { className: 'kp-search-progressline' }, h('span', { className: 'kp-spinner sm' }), message.stageLabel || '正在思考…'),
        h('div', { className: 'kp-search-stages' }, SEARCH_STAGES.map(([key, label], i) => h('div', {
          key, className: 'kp-search-stage ' + (i < current ? 'done' : i === current ? 'active' : ''),
        }, h('span', { className: 'kp-search-stage-dot' }, i < current ? h(Icon, { name: 'check', size: 10 }) : i === current ? h('span', { className: 'kp-spinner sm' }) : null),
          key === 'read' && message.progress ? `${label}（${message.progress.done}/${message.progress.total}）` : label))),
        message.queries?.length ? h('div', { className: 'kp-search-queries' }, message.queries.map((q, i) => h('span', { key: i, className: 'kp-search-query', title: q }, q))) : null);
    }

    function SearchSourceList({ sources, onOpen, activeUrl }) {
      if (!sources?.length) return null;
      return h('div', { className: 'kp-search-src-grid' }, sources.map((source) => h('button', {
        key: source.id || source.url, type: 'button', className: 'kp-search-src ' + (activeUrl === source.url ? 'active' : ''),
        onClick: () => onOpen(source), title: '在右侧预览这个来源',
      },
        h('span', { className: 'kp-search-src-num' }, String(source.id || '').replace(/^S/, '') || '·'),
        h('span', { className: 'kp-search-src-main' },
          h('div', { className: 'kp-search-src-title' }, source.title || source.url),
          h('div', { className: 'kp-search-src-meta' }, h('span', { className: 'kp-search-kind ' + (source.kind || 'web') }, searchKindLabel(source.kind)), h('span', null, searchSiteOf(source)), source.publishedAt ? h('span', null, '· ' + String(source.publishedAt).slice(0, 10)) : null)))));
    }

    function SearchTurn({ pair, onOpenSource, activeUrl, isLast }) {
      const { user, assistant } = pair;
      const message = assistant;
      if (!message) return user ? h('div', { className: 'kp-search-turn' }, h('div', { className: 'kp-search-qrow' }, h('div', { className: 'kp-search-qbubble' }, user.text))) : null;
      const working = message.status === 'working';
      const sources = message.sources || [];
      function openCitation(sourceId) {
        const found = sources.find((source) => source.id === sourceId || String(source.id).toUpperCase() === sourceId);
        if (found) onOpenSource(found);
      }
      return h('div', { className: 'kp-search-turn' },
        user ? h('div', { className: 'kp-search-qrow' }, h('div', { className: 'kp-search-qbubble' }, user.text)) : null,
        h('div', { className: 'kp-search-arow' },
          h('div', { className: 'kp-search-avatar' }, h(Icon, { name: 'brain', size: 17 })),
          h('div', { className: 'kp-search-acontent' },
            message.status === 'error' ? h('div', { className: 'kp-search-error', role: 'alert' }, h(Icon, { name: 'warning', size: 16 }), h('span', null, message.error || '这次搜索没有完成，请稍后再试。')) : null,
            message.status === 'stopped' ? h('div', { className: 'kp-search-error', style: { background: 'var(--kp-layer)', borderColor: 'var(--kp-border)', color: 'var(--kp-text2)' } },
              h(Icon, { name: 'info', size: 16 }), h('span', null, '已停止本次搜索，下面是已经生成的内容。')) : null,
            h(SearchProgress, { message }),
            message.text ? h('div', { className: 'kp-search-answer' }, h(Markdown, { text: message.text, onCitation: openCitation })) : (working ? h('div', { className: 'kp-dim', style: { fontSize: 12.5 } }, 'DSH 正在搜索并阅读，找到的来源会随时出现在这里…') : null),
            sources.length ? h('div', { className: 'kp-search-sources-head' }, h(Icon, { name: 'link', size: 14 }), '来源与延伸阅读', h('span', { className: 'count' }, `${sources.length} 个链接 · 点击在右侧预览`)) : null,
            h(SearchSourceList, { sources, onOpen: onOpenSource, activeUrl }),
            !working && message.status === 'done' && sources.length && isLast ? h('div', { className: 'kp-search-deliver-banner' },
              h('div', { className: 'kp-search-deliver-banner-icon' }, h(Icon, { name: 'upload', size: 15 })),
              h('div', { className: 'kp-search-deliver-banner-text' }, h('strong', null, '把好资料留下来。'), ' 点开任意来源，在右侧一键投递到知识库，接着阅读、划词问 DSH、整理笔记并排进日历。')) : null)));
    }

    function SearchPreview({ preview, data, loading, error, delivering, existingDoc, onClose, onRetry, onDeliver, onOpenDoc }) {
      const title = data?.title || preview.title || '来源预览';
      const site = searchSiteOf(preview);
      const blocks = data?.blocks || [];
      const excerpt = preview.snippet || '';
      return h('aside', { className: 'kp-search-preview', 'aria-label': '来源预览' },
        h('div', { className: 'kp-searchp-top' },
          h('div', { className: 'kp-searchp-label' }, h(Icon, { name: 'book', size: 15 }), '来源预览'),
          h('a', { className: 'kp-iconbtn', href: preview.url, target: '_blank', rel: 'noreferrer', title: '在新标签打开原网页', 'aria-label': '在新标签打开原网页' }, h(Icon, { name: 'arrowRight', size: 16, style: { transform: 'rotate(-45deg)' } })),
          h('button', { className: 'kp-iconbtn', onClick: onClose, title: '关闭来源预览', 'aria-label': '关闭来源预览' }, h(Icon, { name: 'close', size: 18 }))),
        h('div', { className: 'kp-searchp-scroll' },
          h('div', { className: 'kp-searchp-inner' },
            h('div', { className: 'kp-searchp-meta' },
              h('span', { className: 'kp-search-kind ' + (preview.kind || 'web') }, searchKindLabel(preview.kind)), h('span', { className: 'kp-searchp-site' }, site),
              existingDoc ? h('span', { className: 'kp-chip green', style: { fontSize: 10.5 } }, h(Icon, { name: 'check', size: 11 }), ' 已在知识库') : h('span', { className: 'kp-searchp-site' }, '· AI 搜索来源')),
            h('h2', { className: 'kp-searchp-heading' }, title),
            h('div', { className: 'kp-searchp-actions' },
              existingDoc
                ? h('button', { className: 'kp-btn primary', onClick: () => onOpenDoc(existingDoc.id) }, h(Icon, { name: 'book', size: 15 }), '打开知识库资料')
                : h('button', { className: 'kp-btn primary', disabled: delivering, onClick: onDeliver }, delivering ? h('span', { className: 'kp-spinner white sm' }) : h(Icon, { name: 'plus', size: 15 }), delivering ? '正在投递到知识库…' : '投递到知识库'),
              h('a', { className: 'kp-btn', href: preview.url, target: '_blank', rel: 'noreferrer' }, '打开原网页 ', h(Icon, { name: 'arrowRight', size: 14, style: { transform: 'rotate(-45deg)' } }))),
            excerpt ? h('div', { className: 'kp-searchp-snippet' }, excerpt) : null,
            loading ? h('div', { className: 'kp-searchp-loading' }, h('span', { className: 'kp-spinner' }), h('span', null, '正在用 DSH 阅读并提取这个网页的正文…')) : null,
            !loading && error ? h('div', { className: 'kp-search-error', role: 'alert' }, h(Icon, { name: 'warning', size: 16 }), h('div', null, h('div', null, error), h('button', { className: 'kp-btn sm', style: { marginTop: 8 }, onClick: onRetry }, h(Icon, { name: 'refresh', size: 13 }), '重新提取'))) : null,
            !loading && data ? h(React.Fragment, null,
              h('div', { className: 'kp-searchp-divider' }),
              blocks.length ? h('div', { className: 'kp-article-content kp-searchp-article' }, blocks.map((block, i) => {
                if (block.type === 'image') return h('div', { key: i, className: 'kp-i' }, h(Icon, { name: 'image', size: 18, style: { display: 'block', margin: '0 auto 6px' } }), '这张图片未在预览中展开，可打开原网页查看，或投递后在知识库里处理。');
                if (block.type === 'math') return h('div', { key: i, className: 'kp-block' }, h('div', { className: 'kp-math-display', dangerouslySetInnerHTML: { __html: block.html || '' } }));
                const cls = block.type === 'li' ? 'kp-li' : block.type === 'quote' ? 'kp-quote' : block.type === 'code' ? 'kp-code' : null;
                if (block.type === 'h2' || block.type === 'h3') return h('div', { key: i, className: 'kp-block' }, h(block.type, block.html ? { dangerouslySetInnerHTML: { __html: block.html } } : null, block.html ? undefined : block.text));
                return h('div', { key: i, className: 'kp-block' + (cls ? ' ' + cls : '') }, block.html ? h('div', { className: cls || undefined, dangerouslySetInnerHTML: { __html: block.html } }) : h('div', { className: cls || undefined }, block.text));
              })) : h('div', { className: 'kp-dim', style: { lineHeight: 1.8 } }, data.content || '没有提取到正文，请打开原网页查看。'),
              data.aiFrom === 'image' ? h('div', { className: 'kp-chip accent', style: { marginTop: 12 } }, 'DSH 识图整理') : null) : null,
            !loading ? h('div', { className: 'kp-searchp-note' }, '正文是 DSH 为检索结果提取的阅读预览，可能省略图片、表格或动态内容。投递到知识库后会保存原文并自动整理摘要、标签和核心概念；重要信息请对照原网页。') : null)));
    }

    function SearchView({ snap, refresh, notify, onOpenDoc, onDelivered }) {
      const threads = snap.searchThreads || [];
      const [threadId, setThreadId] = useState(null);
      const [live, setLive] = useState(null);
      const [draft, setDraft] = useState('');
      const [mode, setMode] = useState('smart');
      const [busy, setBusy] = useState(false);
      const [historyOpen, setHistoryOpen] = useState(false);
      const [preview, setPreview] = useState(null);
      const [previewData, setPreviewData] = useState(null);
      const [previewLoading, setPreviewLoading] = useState(false);
      const [previewError, setPreviewError] = useState('');
      const [delivering, setDelivering] = useState(false);
      const textareaRef = useRef(null);
      const messagesRef = useRef(null);
      const abortRef = useRef(null);
      const previewTicket = useRef(0);
      const activeThread = live || (threadId ? threads.find((thread) => thread.id === threadId) : null) || null;
      const existingDoc = preview ? snap.documents.find((doc) => doc.sourceUrl === preview.url) : null;
      const turns = useMemo(() => {
        const messages = activeThread?.messages || [];
        const result = [];
        for (let i = 0; i < messages.length; i++) {
          const message = messages[i];
          if (message.role === 'user') {
            const assistant = messages[i + 1]?.role === 'assistant' ? messages[++i] : null;
            result.push({ key: message.id, user: message, assistant });
          } else result.push({ key: message.id, user: null, assistant: message });
        }
        return result;
      }, [activeThread]);

      useEffect(() => {
        const el = messagesRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      }, [activeThread]);
      useEffect(() => () => { abortRef.current?.abort(); previewTicket.current++; }, []);
      useEffect(() => {
        if (!preview) return;
        function onKey(e) { if (e.key === 'Escape') resetPreview(); }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [preview]);

      function resetPreview() {
        previewTicket.current++;
        setPreview(null); setPreviewData(null); setPreviewError(''); setPreviewLoading(false);
      }
      function patchLive(fn) {
        setLive((previous) => {
          if (!previous) return previous;
          const messages = previous.messages.slice();
          const last = { ...messages[messages.length - 1] };
          fn(last);
          messages[messages.length - 1] = last;
          return { ...previous, updatedAt: new Date().toISOString(), messages };
        });
      }
      async function submit(prefill) {
        const query = (typeof prefill === 'string' ? prefill : draft).trim();
        if (!query || busy) return;
        setDraft(''); setHistoryOpen(false);
        const historyThread = threadId ? threads.find((thread) => thread.id === threadId) : null;
        const now = new Date().toISOString();
        const optimisticId = 'pending-' + Date.now();
        setLive({
          id: historyThread?.id || optimisticId, title: historyThread?.title || query.slice(0, 60), createdAt: historyThread?.createdAt || now, updatedAt: now,
          messages: [
            ...(historyThread?.messages || []),
            { id: 'pending-user', role: 'user', text: query, createdAt: now },
            { id: 'pending-assistant', role: 'assistant', text: '', status: 'working', mode, sources: [], queries: [], intent: '', readCount: 0, error: null, stage: 'plan', stageLabel: '正在连接 DSH，理解你的问题…' },
          ],
        });
        setBusy(true);
        const controller = new AbortController();
        abortRef.current = controller;
        let gotTerminal = false, terminalError = '', terminalStopped = false, finalThread = null;
        function handleEvent(event) {
          if (!event?.type) return;
          if (event.type === 'start') {
            const started = event.thread;
            if (started?.messages?.length) {
              const messages = started.messages.slice();
              const last = { ...messages[messages.length - 1], stage: 'plan', stageLabel: '正在连接 DSH，理解你的问题…' };
              messages[messages.length - 1] = last;
              setLive({ ...started, messages });
            }
            if (started?.id) setThreadId(started.id);
          } else if (event.type === 'stage') {
            patchLive((message) => { message.stage = event.stage; if (event.label) message.stageLabel = event.label; });
          } else if (event.type === 'plan') {
            patchLive((message) => { message.queries = event.queries || []; message.intent = event.intent || ''; });
          } else if (event.type === 'sources') {
            patchLive((message) => { message.sources = event.sources || []; });
          } else if (event.type === 'progress') {
            patchLive((message) => { message.stage = 'read'; message.progress = { done: event.done || 0, total: event.total || 0 }; if (event.label) message.stageLabel = event.label; });
          } else if (event.type === 'delta') {
            patchLive((message) => { message.text = (message.text || '') + (event.text || ''); if (message.stage !== 'answer') { message.stage = 'answer'; message.stageLabel = '综合来源，整理带引用的回答'; } });
          } else if (event.type === 'done') {
            gotTerminal = true; finalThread = event.thread || null; if (finalThread) setLive(finalThread);
          } else if (event.type === 'error') {
            gotTerminal = true; terminalError = event.error || '搜索没有完成，请稍后再试。'; terminalStopped = !!event.stopped; finalThread = event.thread || null; if (finalThread) setLive(finalThread);
          }
        }
        try {
          const response = await fetch(`${API}/search/stream`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ threadId: historyThread?.id, query, mode }), signal: controller.signal,
          });
          if (!response.ok) {
            let message = '';
            try { message = (await response.json()).error; } catch { /* non-JSON error */ }
            throw new Error(message || `搜索请求没有成功（${response.status}），请稍后重试。`);
          }
          if (!response.body?.getReader) throw new Error('当前环境不支持流式读取，请更新 DSH Desktop 后重试。');
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let split;
            while ((split = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, split).trim();
              buffer = buffer.slice(split + 1);
              if (line) handleEvent(JSON.parse(line));
            }
          }
          buffer += decoder.decode();
          if (buffer.trim()) handleEvent(JSON.parse(buffer.trim()));
          if (!gotTerminal) throw new Error('搜索连接中断了，请再试一次。');
          await refresh();
          if (finalThread?.id) setThreadId(finalThread.id);
          setLive(null); setBusy(false);
          if (terminalStopped) notify('已停止本次搜索。');
          else if (terminalError) notify(terminalError, 'error');
        } catch (error) {
          await refresh();
          setLive(null); setBusy(false);
          if (error?.name === 'AbortError') notify('已停止本次搜索。');
          else notify(error?.message || '搜索没有完成，请稍后再试。', 'error');
        } finally {
          if (abortRef.current === controller) abortRef.current = null;
        }
      }
      async function stopSearch() {
        try {
          const id = live?.id && !String(live.id).startsWith('pending-') ? live.id : (threadId || '');
          await api('/search/cancel', { body: { threadId: id } });
        } catch { abortRef.current?.abort(); }
      }
      function newSearch() {
        if (busy) return;
        setLive(null); setThreadId(null); setDraft(''); setHistoryOpen(false); resetPreview();
        setTimeout(() => textareaRef.current?.focus(), 0);
      }
      function openThread(id) {
        if (busy) return;
        setLive(null); setThreadId(id); setHistoryOpen(false); setDraft(''); resetPreview();
      }
      async function deleteThread(id, event) {
        event?.stopPropagation();
        if (busy && (id === threadId || id === live?.id)) { notify('这条搜索还在进行中，请先停止再删除。'); return; }
        if (!window.confirm('删除这条搜索记录吗？知识库里已经投递的资料不会受影响。')) return;
        try {
          await api('/search/thread/delete', { body: { id } });
          if (threadId === id) setThreadId(null);
          await refresh(); notify('已删除这条搜索记录。');
        } catch (error) { notify(error.message || '删除失败，请稍后重试。', 'error'); }
      }
      function useSuggestion(text) {
        if (busy) return;
        setDraft(text);
        setTimeout(() => { const el = textareaRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
      }
      async function openSource(source) {
        if (!source?.url) return;
        const ticket = ++previewTicket.current;
        setPreview(source); setPreviewData(null); setPreviewError(''); setPreviewLoading(true);
        try {
          const result = await api('/search/source?url=' + encodeURIComponent(source.url));
          if (ticket !== previewTicket.current) return;
          setPreviewData(result.source || null);
        } catch (error) {
          if (ticket !== previewTicket.current) return;
          setPreviewError(error.message || '这个网页暂时没能提取正文，可以打开原网页查看。');
        } finally {
          if (ticket === previewTicket.current) setPreviewLoading(false);
        }
      }
      async function deliverPreview() {
        if (!preview || delivering) return;
        setDelivering(true);
        try {
          const result = await api('/import', { body: { kind: 'url', url: preview.url } });
          if (!result?.doc?.id) throw new Error('投递没有返回资料，请稍后再试。');
          resetPreview();
          await onDelivered(result.doc);
        } catch (error) { notify(error.message || '投递失败，请稍后重试。', 'error'); }
        finally { setDelivering(false); }
      }

      const history = historyOpen ? h(React.Fragment, null,
        h('div', { className: 'kp-search-history-mask', onClick: () => setHistoryOpen(false) }),
        h('div', { className: 'kp-search-history', role: 'dialog', 'aria-label': '搜索历史' },
          h('div', { className: 'kp-search-history-head' }, h('span', null, `搜索历史 · ${threads.length}`), h('span', { style: { fontSize: 10.5, fontWeight: 500, color: 'var(--kp-text3)' } }, '自动保存在本地')),
          threads.length ? threads.map((thread) => h('div', { key: thread.id, className: 'kp-sh-row ' + ((live?.id === thread.id || threadId === thread.id) ? 'active' : '') },
            h('button', { className: 'kp-sh-open', type: 'button', disabled: busy, onClick: () => openThread(thread.id), title: thread.title },
              h('div', { className: 'kp-sh-title' }, thread.title), h('div', { className: 'kp-sh-meta' }, `${thread.messages.length} 条消息 · ${searchDate(thread.updatedAt)}`)),
            h('button', { className: 'kp-iconbtn danger', type: 'button', disabled: busy && (thread.id === threadId || thread.id === live?.id), onClick: (event) => deleteThread(thread.id, event), 'aria-label': '删除搜索记录', title: '删除这条搜索记录' }, h(Icon, { name: 'trash', size: 13 }))))
            : h('div', { className: 'kp-dim', style: { padding: '18px 10px 20px', textAlign: 'center' } }, '还没有搜索记录。搜过的内容会自动留在这里。'))) : null;

      const topbar = h('div', { className: 'kp-search-top' },
        h('div', { className: 'kp-search-top-left' }, h('span', { className: 'kp-search-top-icon' }, h(Icon, { name: 'search', size: 15 })), 'AI 搜索',
          h('span', { className: 'kp-search-top-note' }, '由 DSH 模型与联网能力驱动')),
        h('div', { className: 'kp-search-top-right' },
          h('button', { className: 'kp-search-ghostbtn', type: 'button', disabled: busy, onClick: newSearch, title: '开始新的搜索' }, h(Icon, { name: 'plus', size: 14 }), '新搜索'),
          h('button', { className: 'kp-search-ghostbtn', type: 'button', onClick: () => setHistoryOpen((value) => !value), 'aria-expanded': historyOpen, title: '查看搜索历史' }, h(Icon, { name: 'clock', size: 14 }), '历史', threads.length ? h('span', { className: 'kp-chip', style: { fontSize: 10, padding: '0 5px' } }, threads.length) : null)));

      let content;
      if (!activeThread) {
        content = h('div', { className: 'kp-search-empty' },
          h('div', { className: 'kp-search-empty-orb' }, h(Icon, { name: 'search', size: 27 })),
          h('h1', null, '探索未至之境'),
          h('p', { className: 'kp-search-empty-sub' }, '让 DSH 替你搜索、核对来源并总结。从一句话开始，把找到的好资料带回知识库。'),
          h(SearchComposer, {
            value: draft, onChange: setDraft, onSubmit: submit, onStop: stopSearch, busy, mode, onModeChange: setMode, textareaRef, hint: 'DSH 会联网搜索并阅读多个来源，再给你带引用的总结 · Enter 发送，Shift+Enter 换行',
          }),
          h('div', { className: 'kp-search-sug-title' }, h(Icon, { name: 'sparkles', size: 13 }), '试试这样问'),
          h('div', { className: 'kp-search-sugs' }, SEARCH_SUGGESTIONS.map((item) => h('button', {
            key: item.text, type: 'button', className: 'kp-search-sug', onClick: () => useSuggestion(item.text), title: '点击填入搜索框，可再修改',
          }, h('span', { className: 'kp-search-sug-icon ' + item.tone }, h(Icon, { name: item.icon, size: 15 })), h('span', { className: 'kp-search-sug-text' }, item.text), h('span', { className: 'kp-search-sug-go' }, h(Icon, { name: 'arrowRight', size: 14 }))))));
      } else {
        content = h('div', { className: 'kp-search-body' },
          h('section', { className: 'kp-search-chatcol' },
            h('div', { className: 'kp-search-messages kp-scroll', ref: messagesRef },
              h('div', { className: 'kp-search-thread' }, turns.map((pair, index) => h(SearchTurn, {
                key: pair.key, pair, onOpenSource: openSource, activeUrl: preview?.url || '', isLast: index === turns.length - 1,
              })))),
            h('div', { className: 'kp-search-thread-composer' }, h(SearchComposer, {
              value: draft, onChange: setDraft, onSubmit: submit, onStop: stopSearch, busy, mode, onModeChange: setMode, textareaRef,
              placeholder: '继续追问，或换一个想搜的方向…', hint: busy ? 'DSH 正在研究中 · 点击右侧方形按钮可以停止搜索' : 'Enter 发送 · Shift+Enter 换行 · 继续追问会记得上文',
            }))),
          preview ? h(SearchPreview, {
            preview, data: previewData, loading: previewLoading, error: previewError, delivering, existingDoc,
            onClose: resetPreview, onRetry: () => openSource(preview), onDeliver: deliverPreview, onOpenDoc,
          }) : null);
      }
      return h('div', { className: 'kp-search-root' }, topbar, history, content);
    }

    function KnowledgePanelIcon({ size }) {
      return h('svg', { 'data-dsh-panel-entry': 'knowledge-os', viewBox: '0 0 16 16', width: size || 16, height: size || 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M3 2.5h7.3L13 5.2V13.5H3z' }),
        h('path', { d: 'M10.3 2.5v2.7H13' }),
        h('path', { d: 'M5.3 8.2h5.4M5.3 10.7h3.3' }),
        h('path', { d: 'M5.3 6h1.8' }));
    }

    function App() {
      const [snap, setSnap] = useState(null);
      const [health, setHealth] = useState(null);
      const [loadError, setLoadError] = useState('');
      const [view, setView] = useState('today');
      const [docId, setDocId] = useState(null);
      const [readerReturnView, setReaderReturnView] = useState('library');
      const [importOpen, setImportOpen] = useState(false);
      const [reloadToken, setReloadToken] = useState(0);
      const [toast, setToast] = useState(null);
      const [practiceIntent, setPracticeIntent] = useState(null);
      const [calendarIntent, setCalendarIntent] = useState(null);

      const notify = useCallback((message, type = '', action = null) => {
        setToast({ id: Date.now() + Math.random(), message, type, action });
      }, []);
      const refresh = useCallback(async () => {
        try { const data = await api('/snapshot'); setSnap(data); setLoadError(''); return data; }
        catch (e) { setLoadError(e.message || '加载失败'); return null; }
      }, []);

      useEffect(() => {
        let style = document.getElementById('kp-knowledge-os-style');
        if (!style) { style = document.createElement('style'); style.id = 'kp-knowledge-os-style'; document.head.appendChild(style); }
        style.textContent = CSS;
      }, []);
      useEffect(() => { let alive = true; (async () => { await refresh(); try { const hres = await api('/health'); if (alive) setHealth(hres); } catch { /* health is optional */ } })(); return () => { alive = false; }; }, [refresh]);
      useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast((cur) => cur && cur.id === toast.id ? null : cur), toast.action ? 9000 : toast.type === 'error' ? 6500 : 4200); return () => clearTimeout(timer); }, [toast]);

      function openDoc(id) { setReaderReturnView(view === 'practice' ? 'library' : view); setDocId(id); }
      function navigate(next) { setDocId(null); setView(next); }
      async function enrichDocument(id) {
        try {
          const { doc: updated } = await api('/ai/enrich', { body: { id } });
          await refresh(); setReloadToken((n) => n + 1);
          const bits = [(updated?.deepStats?.imagesOCR || 0) ? `${updated.deepStats.imagesOCR} 张图片` : '', (updated?.deepStats?.pagesOCR || 0) ? `${updated.deepStats.pagesOCR} 页 PDF` : ''].filter(Boolean);
          notify(bits.length ? `AI 已识别 ${bits.join('、')} 并整理摘要与标签` : 'AI 已整理摘要、标签与核心概念', 'success');
        } catch (e) {
          await refresh(); setReloadToken((n) => n + 1);
          notify(e.message || 'AI 整理失败，可在资料页点击“重试 AI 整理”。', 'error');
        }
      }
      async function handleImported(doc) {
        setImportOpen(false); setReaderReturnView('library'); setDocId(doc.id);
        await refresh();
        notify(`已添加《${doc.title}》，AI 正在解析内容并整理摘要…`);
        enrichDocument(doc.id);
      }
      async function handleSearchDelivered(doc) {
        await refresh();
        setReaderReturnView('search'); setDocId(doc.id);
        notify(`已收进知识库《${doc.title}》，DSH 正在解析并整理…`);
        enrichDocument(doc.id);
      }
      function startTodayReview() {
        setPracticeIntent({ type: 'cards', nonce: Date.now() + Math.random() });
        setDocId(null); setView('practice');
      }
      function addTaskOn(date) {
        setCalendarIntent({ type: 'add', date: date || todayStr(), nonce: Date.now() + Math.random() });
        setDocId(null); setView('calendar');
      }
      function navigateFromToday(next) {
        if (next === 'calendar') { setView('calendar'); setDocId(null); } else { setView(next); setDocId(null); }
      }

      const tabs = [['today', '今天', 'sun'], ['search', '搜索', 'search'], ['library', '资料', 'book'], ['calendar', '日历', 'calendar'], ['practice', '练习', 'target']];
      const toastNode = toast ? h('div', { className: 'kp-toast ' + (toast.type || ''), role: 'status' },
        h(Icon, { name: toast.type === 'success' ? 'check' : toast.type === 'error' ? 'warning' : 'info', size: 15 }),
        h('span', { style: { flex: 1 } }, toast.message),
        toast.action ? h('button', { onClick: () => { const fn = toast.action.onClick; setToast(null); fn?.(); } }, toast.action.label || '撤销') : null,
        h('button', { onClick: () => setToast(null), 'aria-label': '关闭提示', style: { background: 'transparent', padding: 3 } }, h(Icon, { name: 'close', size: 13 }))) : null;

      let body;
      if (!snap) {
        body = h('div', { className: 'kp-loading' },
          loadError ? h('div', { style: { maxWidth: 420, textAlign: 'center' } }, h('div', { className: 'kp-empty-icon', style: { margin: '0 auto 12px' } }, h(Icon, { name: 'warning', size: 24 })), h('div', { style: { fontWeight: 680, marginBottom: 6 } }, '知识平台暂时没有加载成功'), h('div', { className: 'kp-errorbox' }, loadError), h('button', { className: 'kp-btn primary', onClick: refresh }, h(Icon, { name: 'refresh', size: 15 }), '重新加载'))
          : h('div', null, h('div', { className: 'kp-spinner' }), h('div', { style: { marginTop: 10 } }, '正在打开你的知识平台…')));
      } else {
        // Keep all five workspaces mounted and only toggle visibility. That
        // preserves an in-progress exam, AI plan undo, filters, calendar month
        // and graph mode across tabs and while a document is open.
        const hideWorkspace = docId ? { display: 'none' } : undefined;
        const pages = [
          ['today', h(TodayView, { snap, refresh, notify, onOpenDoc: openDoc, onNavigate: navigateFromToday, onStartReview: startTodayReview, onOpenImport: () => setImportOpen(true), onOpenTask: addTaskOn })],
          ['search', h(SearchView, { snap, refresh, notify, onOpenDoc: openDoc, onDelivered: handleSearchDelivered })],
          ['library', h(LibraryView, { snap, refresh, notify, onOpenDoc: openDoc, onOpenImport: () => setImportOpen(true) })],
          ['calendar', h(CalendarView, { snap, refresh, notify, onOpenDoc: openDoc, intent: calendarIntent, clearIntent: () => setCalendarIntent(null) })],
          ['practice', h(PracticeView, { snap, refresh, notify, intent: practiceIntent, clearIntent: () => setPracticeIntent(null) })],
        ];
        body = h(React.Fragment, null,
          h('header', { className: 'kp-header', style: hideWorkspace },
            h('div', { className: 'kp-brand' }, h('div', { className: 'kp-logo' }, h(Icon, { name: 'brain', size: 21 })), h('div', null, h('div', { className: 'kp-brand-name' }, '知识平台'), h('div', { className: 'kp-brand-sub' }, 'Knowledge OS'))),
            h('nav', { className: 'kp-tabs', 'aria-label': '知识平台导航' }, tabs.map(([k, label, icon]) => h('button', { key: k, className: 'kp-tab ' + (view === k ? 'active' : ''), 'aria-pressed': view === k, onClick: () => navigate(k) }, h(Icon, { name: icon, size: 15 }), label))),
            h('div', { className: 'kp-header-right' },
              h('div', { className: 'kp-ai-chip', title: health?.aiReady ? '由 DeepSeek Harness 当前模型提供能力' : 'AI 服务正在检查' }, h('span', { className: 'kp-ai-dot', style: health && !health.aiReady ? { background: 'var(--kp-red)' } : undefined }), health?.aiReady ? `DSH · ${health.model || '已连接'}` : health ? 'DSH 未就绪' : 'DSH 已连接'),
              h('button', { className: 'kp-btn primary', onClick: () => setImportOpen(true) }, h(Icon, { name: 'plus', size: 16 }), '添加资料'))),
          h('main', { className: 'kp-main ' + (view === 'search' ? 'kp-main-search' : 'kp-scroll'), style: hideWorkspace },
            pages.map(([key, page]) => h('div', { key, 'data-kp-view': key, style: view === key ? undefined : { display: 'none' } }, page))),
          docId ? h(ReaderView, { docId, refresh, notify, reloadToken, onEnriched: () => setReloadToken((n) => n + 1), onBack: () => { setDocId(null); setView(readerReturnView || 'library'); refresh(); } }) : null);
      }
      return h('div', { className: 'kp-root' },
        body,
        importOpen ? h(ImportModal, { onClose: () => setImportOpen(false), onImported: handleImported }) : null,
        toastNode);
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'knowledge-os', order: 45, label: () => '知识平台' }, KnowledgePanelIcon));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'knowledge-os' }, App));
      },
    };
  },
});
