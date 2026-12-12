// tools/stats-news/sync.js … jobs.agent-best.net の統計レポート（/news/）の記録と数字を受け取る（2026-12-12）
//
//   node tools/stats-news/sync.js          … jobsite の _news/published.json と data/stats/ の必要な月を取ってくる
//   node tools/stats-news/sync.js --wait   … 先に jobsite の今日の update-jobs（毎週月曜6時）が終わるのを最大20分待つ
//
// 厚労省の発表を読み取るのは jobsite だけ（tools/stats-news/run.js）。同じ発表を2か所で読むと、
// 片方だけ検算に落ちたときに jobs と skill で記事が食い違うため。skill はできあがった記録をそのまま使う。
// ページは news.js（jobsite と鏡写し）が組み立て、canonical は jobs に向ける（static-pages.js の 5d）。
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const RAW = 'https://raw.githubusercontent.com/agentbest/jobsite/main/';
const API = 'https://api.github.com/repos/agentbest/jobsite/actions/workflows/update-jobs.yml/runs?per_page=1';
const headers = { 'User-Agent': 'skill-stats-news', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) };

async function waitJobs(){
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  for(let i = 0; i < 40; i++){
    try {
      const r = await (await fetch(API, { headers })).json();
      const run = r.workflow_runs && r.workflow_runs[0];
      const day = run && new Date(Date.parse(run.created_at) + 9 * 3600e3).toISOString().slice(0, 10);
      if(run && day === today && run.status === 'completed'){ console.log(`jobsite の今日の更新は終わっています（${run.conclusion}）`); return; }
      if(run && day !== today && i >= 4){ console.log('jobsite の今日の更新が見当たりません（前回の記録を使います）'); return; }
    } catch(e){ console.log(`jobsite の状況を読めませんでした（${e.message}）`); }
    await new Promise(r => setTimeout(r, 30000));
  }
  console.log('20分待っても jobsite の更新が終わらないので、いまある記録で続けます');
}

(async () => {
  if(process.argv.includes('--wait')) await waitJobs();
  const res = await fetch(RAW + '_news/published.json', { headers: { 'User-Agent': headers['User-Agent'] } });
  if(!res.ok) throw new Error(`published.json を取れません（${res.status}）`);
  const pub = await res.json();
  const need = new Set(pub.map(p => `${p.theme === 'chingin' ? 'chingin' : 'kyujin'}/${p.month}`));
  for(const k of need){
    const f = path.join(ROOT, 'data', 'stats', `${k}.json`);
    const r = await fetch(`${RAW}data/stats/${k}.json`, { headers: { 'User-Agent': headers['User-Agent'] } });
    if(!r.ok){ console.log(`⚠ data/stats/${k}.json を取れません（${r.status}）`); continue; }
    const txt = await r.text(); JSON.parse(txt);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt, 'utf8');
  }
  fs.mkdirSync(path.join(ROOT, '_news'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, '_news', 'published.json'), JSON.stringify(pub, null, 1) + '\n', 'utf8');
  console.log(`統計レポート ${pub.length}本ぶんの記録を受け取りました`);
})().catch(e => { console.error(e.message); process.exit(1); });
