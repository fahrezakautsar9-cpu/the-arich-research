import React, { useEffect, useMemo, useState } from 'react';
import DashboardOverview from './DashboardOverview.jsx';
import MethodGuide from './MethodGuide.jsx';
import {
  Activity, ArrowRight, BarChart3, BookOpen, CircleHelp,
  ExternalLink, Globe2, LayoutDashboard, Menu, X
} from 'lucide-react';
import {
  CartesianGrid, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis
} from 'recharts';

const PAGES = [
  { id: 'overview', label: 'Ringkasan', hint: 'Mulai dari sini', icon: LayoutDashboard },
  { id: 'peers', label: 'Rupiah vs kawasan', hint: 'Bandingkan 4 negara', icon: Globe2 },
  { id: 'markets', label: 'Pasar global', hint: 'Saham, emas, Bitcoin', icon: BarChart3 },
  { id: 'drivers', label: 'Indikator global', hint: 'Dolar AS dan yield', icon: Activity },
  { id: 'method', label: 'Data & metode', hint: 'Rumus dan sumber', icon: BookOpen },
];
const PERIODS = [['1m', '1 bulan'], ['3m', '3 bulan'], ['1y', '1 tahun'], ['ytd', 'YTD'], ['all', 'Semua']];
const VALID_PAGES = new Set(PAGES.map(p => p.id));
const VALID_PERIODS = new Set(PERIODS.map(([k]) => k));
const COLORS = { idr: '#ca573c', peer: '#304f58', dollar: '#446c93', muted: '#a9b4b2', gold: '#b28a3d', btc: '#8267a4' };

const PEER_SERIES = [
  { id: 'usdidr', label: 'Indonesia (IDR)', color: COLORS.idr, group: 'core' },
  { id: 'usdmyr', label: 'Malaysia (MYR)', color: '#304f58', group: 'asean' },
  { id: 'usdthb', label: 'Thailand (THB)', color: '#5f8c74', group: 'asean' },
  { id: 'usdphp', label: 'Filipina (PHP)', color: '#446c93', group: 'asean' },
  { id: 'usdsgd', label: 'Singapura (SGD)', color: '#b28a3d', group: 'asean' },
  { id: 'usdkrw', label: 'Korea (KRW)', color: '#8267a4', group: 'asia' },
  { id: 'usdinr', label: 'India (INR)', color: '#7f6c58', group: 'asia' },
];
const PEER_LABEL_MAP = Object.fromEntries(PEER_SERIES.map(p => [p.id, p.label]));

const fmt = (n, digits = 1) => Number.isFinite(n) ? new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n) : '—';
const signed = (n, digits = 1, suffix = '%') => Number.isFinite(n) ? `${n > 0 ? '+' : ''}${fmt(n, digits)}${suffix}` : '—';
function formatDate(d, options, fallback = '—') {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return fallback;
  const parsed = new Date(`${d}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? fallback : new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(parsed);
}
const dateFmt = d => formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = d => formatDate(d, { day: 'numeric', month: 'short' }, '');
const pct = (last, first) => Number.isFinite(last) && Number.isFinite(first) && first !== 0 ? (last / first - 1) * 100 : null;

function lookupSeries(market, id) { return market?.series?.find(s => s.id === id); }
function periodStart(key, end) {
  const d = new Date(`${end}T00:00:00Z`);
  if (key === '1m') d.setUTCMonth(d.getUTCMonth() - 1);
  if (key === '3m') d.setUTCMonth(d.getUTCMonth() - 3);
  if (key === '1y') d.setUTCFullYear(d.getUTCFullYear() - 1);
  if (key === 'ytd') return `${d.getUTCFullYear()}-01-01`;
  return key === 'all' ? '1900-01-01' : d.toISOString().slice(0, 10);
}
function filteredPoints(series, period, end, startOverride) {
  if (!series?.points?.length || !end) return [];
  const start = startOverride || periodStart(period, end);
  return series.points.filter(([d, v]) => d >= start && d <= end && Number.isFinite(v));
}
function normalizedSeries(series, period, end, start) {
  const pts = filteredPoints(series, period, end, start);
  if (!pts.length) return [];
  return pts.map(([date, value]) => ({ date, value: pct(value, pts[0][1]) }));
}
function collectMarketChart(market, ids, period, end, start) {
  const byDate = new Map();
  ids.forEach(id => normalizedSeries(lookupSeries(market, id), period, end, start).forEach(({ date, value }) => {
    if (!byDate.has(date)) byDate.set(date, { date });
    byDate.get(date)[id] = value;
  }));
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
function latestDate(market) {
  const dates = market?.series?.flatMap(s => s.points?.length ? [s.points.at(-1)[0]] : []) || [];
  return dates.length ? dates.sort().at(-1) : null;
}
function getAssetRange(market, id, period, end, start) {
  const p = filteredPoints(lookupSeries(market, id), period, end, start);
  return { change: p.length > 1 ? pct(p.at(-1)[1], p[0][1]) : null, first: p[0]?.[0], last: p.at(-1)?.[0] };
}
function tone(n) { return !Number.isFinite(n) ? '' : n > 0 ? 'up' : n < 0 ? 'down' : ''; }

function buildSummaryCsv(analysis, market, period) {
  const active = analysis?.periods?.[period];
  if (!active) return null;
  const s = active.summary || {};
  const idrPts = filteredPoints(lookupSeries(market, 'usdidr'), period, active.end, active.start);
  const rows = [
    ['Bagian', 'Item', 'Nilai', 'Catatan'],
    ['Periode', 'Jendela Analisis', `${active.start} s/d ${active.end}`, `${active.observations ?? 0} observasi bersama`],
    ['Kurs USD/IDR', 'Perubahan (%)', s.idr_change_pct ?? '', idrPts.length ? `${idrPts[0][1]} -> ${idrPts.at(-1)[1]} IDR/USD` : ''],
    ['ASEAN 4', 'Median (%)', s.peer_median_change_pct ?? '', `${s.peer_weaker_count ?? 0}/${s.peer_count ?? 4} melemah`],
    ['Selisih Rupiah', 'Gap vs Median ASEAN (pp)', s.relative_gap_pp ?? '', 'Positif berarti melemah lebih besar'],
    ['Uji Asia 6 Negara', 'Gap vs Asia Luas (pp)', active.sensitivity?.broader_asia?.relative_gap_pp ?? '', 'ASEAN + Korea + India'],
    ['Indikator Global', 'Broad USD (%)', s.broad_usd_change_pct ?? '', `Hingga ${s.broad_usd_asof || ''}`],
    ['Indikator Global', 'US Treasury 10Y (bp)', s.us10y_change_bp ?? '', `Hingga ${s.us10y_asof || ''}`],
  ];
  (active.peer_changes || []).forEach(p => rows.push(['Mata Uang Pembanding', p.label, `${p.change_pct}%`, p.id]));
  (active.assets || []).forEach(a => rows.push(['Aset Pasar', a.label, `${a.change_pct}%`, `${a.start} s/d ${a.end}`]));
  const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '\uFEFF' + rows.map(r => r.map(escape).join(',')).join('\r\n');
}

function Sidebar({ page, period, setPage, mobileOpen, setMobileOpen, onConclusion }) {
  return (
    <>
      {mobileOpen && <button className="mobile-scrim" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark">A<span>.</span></div>
          <div className="brand-text"><strong>The Arich Research</strong><small>INDEPENDENT MARKET RESEARCH</small></div>
          <button className="icon-button close-mobile" aria-label="Tutup menu" onClick={() => setMobileOpen(false)}><X size={19} /></button>
        </div>
        <div className="sidebar-report">
          <span>RISET / 01</span>
          <strong>Rupiah dan tekanan global</strong>
          <small>Periode: {PERIODS.find(([key]) => key === period)?.[1] || '—'}</small>
        </div>
        <div className="sidebar-label">JELAJAHI ANALISIS</div>
        <nav aria-label="Navigasi dashboard">
          {PAGES.map(({ id, label, hint, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? 'active' : ''}`}
              onClick={() => { setPage(id); setMobileOpen(false); window.scrollTo(0, 0); }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="nav-copy"><b>{label}</b><small>{hint}</small></span>
              {page === id && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-help">
          <span>PANDUAN CEPAT</span>
          <p>Pilih periode, baca perbandingan, lalu lihat hasil akhirnya.</p>
          <button onClick={onConclusion}>Lihat kesimpulan <ArrowRight size={15} /></button>
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-note">SNAPSHOT · 2026</div>
          <p>Analisis berbasis data pasar yang dapat diperiksa.</p>
        </div>
      </aside>
    </>
  );
}

function PeriodControl({ period, setPeriod }) {
  return (
    <div className="period-control" role="group" aria-label="Pilih periode">
      {PERIODS.map(([key, label]) => (
        <button key={key} className={period === key ? 'selected' : ''} onClick={() => setPeriod(key)}>{label}</button>
      ))}
    </div>
  );
}

function SectionHead({ eyebrow, title, description, aside }) {
  return (
    <div className="section-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {aside}
    </div>
  );
}

function Metric({ label, value, note, accent = false, icon: Icon }) {
  return (
    <div className={`metric ${accent ? 'accent' : ''}`}>
      <div className="metric-label">{label}{Icon && <Icon size={16} />}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, unit = '%', digits = 1 }) {
  if (!active || !payload?.length) return null;
  const observationDate = typeof label === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(label) ? label : payload[0]?.payload?.date;
  return (
    <div className="chart-tooltip">
      <strong>{dateFmt(observationDate)}</strong>
      {payload.filter(p => Number.isFinite(p.value)).map((p, i) => (
        <div key={`${p.dataKey}-${i}`}>
          <span className="tooltip-dot" style={{ background: p.color }} />
          {p.name}
          <b>{signed(p.value, digits, unit)}</b>
        </div>
      ))}
    </div>
  );
}

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  const qNote = pt.usd >= 0 && pt.idr >= 0
    ? 'Dolar naik & IDR melemah bersamaan'
    : pt.usd < 0 && pt.idr < 0
      ? 'Dolar turun & IDR menguat bersamaan'
      : pt.idr >= 0
        ? 'IDR melemah saat dolar turun'
        : 'IDR menguat saat dolar naik';
  return (
    <div className="chart-tooltip">
      <strong>{dateFmt(pt.date)}</strong>
      <div><span className="tooltip-dot" style={{ background: COLORS.dollar }} />Indeks dolar<b>{signed(pt.usd, 2, '%')}</b></div>
      <div><span className="tooltip-dot" style={{ background: COLORS.idr }} />USD/IDR<b>{signed(pt.idr, 2, '%')}</b></div>
      <div className="tooltip-quadrant">{qNote}</div>
    </div>
  );
}

function ChartFrame({ children, empty, height = 330 }) {
  return <div className="chart-frame" style={{ height }}>{empty ? <div className="empty-chart">Data untuk grafik ini belum tersedia.</div> : children}</div>;
}
function AxisDate({ tickFormatter = shortDate }) {
  return <XAxis dataKey="date" tickFormatter={tickFormatter} tick={{ fill: '#7c8988', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={32} />;
}
function AxisPct({ domain }) {
  return <YAxis tickFormatter={v => `${fmt(v, 0)}%`} tick={{ fill: '#7c8988', fontSize: 11 }} axisLine={false} tickLine={false} width={48} domain={domain || ['auto', 'auto']} />;
}

function Peers({ analysis, market, period, end, start, setPeriod }) {
  const p = analysis?.periods?.[period];
  const peers = [...(p?.peer_changes || [])].filter(x => Number.isFinite(x.change_pct));
  const idr = p?.summary?.idr_change_pct;
  const s = p?.summary || {};
  const sensitivity = p?.sensitivity || s.sensitivity || {};
  const [showBroadAsia, setShowBroadAsia] = useState(false);
  const [selectedPeers, setSelectedPeers] = useState(['usdidr', 'usdmyr', 'usdthb', 'usdphp', 'usdsgd']);

  const visibleSeries = useMemo(
    () => PEER_SERIES.filter(item => item.group !== 'asia' || showBroadAsia),
    [showBroadAsia],
  );
  const activeIds = useMemo(
    () => visibleSeries.filter(item => selectedPeers.includes(item.id)).map(item => item.id),
    [visibleSeries, selectedPeers],
  );
  const multiChart = useMemo(
    () => collectMarketChart(market, activeIds, period, end, start),
    [market, activeIds, period, end, start],
  );

  const toggleAsia = () => {
    const next = !showBroadAsia;
    setShowBroadAsia(next);
    if (next) {
      setSelectedPeers(prev => [...new Set([...prev, 'usdkrw', 'usdinr'])]);
    } else {
      setSelectedPeers(prev => prev.filter(id => id !== 'usdkrw' && id !== 'usdinr'));
    }
  };
  const togglePeerLine = id => {
    if (id === 'usdidr') return;
    setSelectedPeers(curr => curr.includes(id) ? (curr.length > 1 ? curr.filter(x => x !== id) : curr) : [...curr, id]);
  };

  const all = Number.isFinite(idr)
    ? [{ id: 'usdidr', label: PEER_LABEL_MAP.usdidr, change_pct: idr }, ...peers.map(x => ({ ...x, label: PEER_LABEL_MAP[x.id] || x.label }))]
    : peers.map(x => ({ ...x, label: PEER_LABEL_MAP[x.id] || x.label }));
  const max = Math.max(1, ...all.map(x => Math.abs(x.change_pct)));
  const chart = p?.points || [];

  return (
    <>
      <SectionHead
        eyebrow="01 / MATA UANG KAWASAN"
        title="Apakah rupiah melemah sendirian?"
        description="Semua kurs dihitung terhadap dolar AS pada tanggal observasi yang sama. Angka positif berarti mata uang lokal melemah."
        aside={<PeriodControl period={period} setPeriod={setPeriod} />}
      />
      <div className="page-intro">
        <span className="eyebrow">RINGKASAN</span>
        <p>{s.peer_weaker_count ?? peers.filter(x => x.change_pct > 0).length} dari {s.peer_count ?? peers.length} mata uang pembanding melemah pada periode ini. Rupiah berada {signed(s.relative_gap_pp, 1, ' pp')} dari median kelompok ASEAN.</p>
        <small>{dateFmt(p?.start)} hingga {dateFmt(p?.end)} · {p?.observations ?? '—'} hari observasi bersama</small>
      </div>

      <div className="two-col">
        <div className="panel">
          <div className="panel-top">
            <div><span className="eyebrow">PERUBAHAN KURS</span><h3>Siapa melemah paling besar?</h3><p>Perubahan dari titik awal yang sama; satuan persentase.</p></div>
          </div>
          <div className="rank-list">
            {all.length ? [...all].sort((a, b) => b.change_pct - a.change_pct).map(x => (
              <div className={`rank-row ${x.id === 'usdidr' ? 'highlight' : ''}`} key={x.id}>
                <span className="rank-name">{x.label}</span>
                <div className="rank-track"><div style={{ width: `${Math.abs(x.change_pct) / max * 100}%`, background: x.id === 'usdidr' ? COLORS.idr : COLORS.peer }} /></div>
                <b>{signed(x.change_pct)}</b>
              </div>
            )) : <div className="empty-chart">Data perbandingan belum tersedia.</div>}
          </div>
          <div className="panel-foot">Sumber kurs: ECB via Frankfurter · Angka negatif berarti mata uang menguat.</div>
        </div>

        <div className="panel takeaway-panel">
          <span className="eyebrow">SELISIH RUPIAH</span>
          <h3>Dibanding median ASEAN</h3>
          <div className="big-gap">{signed(s.relative_gap_pp, 1, ' pp')}</div>
          <p>Selisih dihitung dari perubahan USD/IDR dikurangi nilai tengah perubahan MYR, THB, PHP, dan SGD.</p>
          <div className="formula">Perubahan IDR − median(4 mata uang ASEAN)</div>
          <p className="subtle">Angka ini memperlihatkan perbedaan kinerja, bukan pembagian pasti antara dampak global dan faktor domestik.</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-top">
          <div>
            <span className="eyebrow">TRAJEKTORI PER NEGARA</span>
            <h3>Pergerakan harian mata uang vs USD</h3>
            <p>Perubahan persentase kumulatif dari awal periode (0%). Klik negara untuk menampilkan atau menyembunyikan garisnya.</p>
          </div>
          <button type="button" className={`peer-asia-btn ${showBroadAsia ? 'active' : ''}`} onClick={toggleAsia}>
            {showBroadAsia ? 'Sembunyikan KRW & INR' : '+ Tambah Korea & India'}
          </button>
        </div>
        <div className="peer-filter-row">
          {visibleSeries.map(item => (
            <button
              key={item.id}
              type="button"
              disabled={item.id === 'usdidr'}
              className={`peer-chip ${activeIds.includes(item.id) ? 'selected' : ''}`}
              onClick={() => togglePeerLine(item.id)}
            >
              <i style={{ background: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
        <ChartFrame empty={!multiChart.length} height={330}>
          <ResponsiveContainer>
            <LineChart data={multiChart} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e9ece9" />
              <ReferenceLine y={0} stroke="#8f9c99" />
              {AxisDate({})}{AxisPct({})}
              <Tooltip content={<ChartTooltip />} />
              {visibleSeries.filter(item => activeIds.includes(item.id)).map(item => (
                <Line
                  key={item.id}
                  isAnimationActive={false}
                  type="monotone"
                  dataKey={item.id}
                  name={item.label}
                  stroke={item.color}
                  strokeWidth={item.id === 'usdidr' ? 3 : 1.9}
                  dot={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
        <div className="panel-foot">Semua seri bersumber dari kurs referensi ECB (Frankfurter) pada tanggal pengamatan yang sama.</div>
      </div>

      <div className="panel">
        <div className="panel-top">
          <div><span className="eyebrow">PERJALANAN SELISIH</span><h3>Kapan rupiah mulai berbeda?</h3><p>Garis di atas nol berarti rupiah melemah lebih besar dari median ASEAN sejak awal periode.</p></div>
        </div>
        <ChartFrame empty={!chart.length} height={300}>
          <ResponsiveContainer>
            <LineChart data={chart} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e9ece9" />
              <ReferenceLine y={0} stroke="#8f9c99" />
              {AxisDate({})}
              <YAxis tickFormatter={v => `${fmt(v, 0)} pp`} tick={{ fill: '#7c8988', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
              <Tooltip content={<ChartTooltip unit=" pp" />} />
              <Line isAnimationActive={false} type="monotone" dataKey="relative_gap_pp" name="Selisih Indonesia" stroke={COLORS.idr} strokeWidth={2.8} dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
        <div className="chart-read"><b>Cara membaca</b><p>Grafik menampilkan selisih kumulatif sejak awal periode. Puncak garis tidak berarti ada satu kejadian yang menjadi penyebabnya.</p></div>
      </div>

      <div className="sensitivity">
        <div>
          <span className="eyebrow">CEK KETAHANAN HASIL</span>
          <h2>Bagaimana jika pembanding diganti?</h2>
          <p>Kesimpulan yang kuat perlu dilihat dengan lebih dari satu kelompok negara. Korea Selatan dan India ditambahkan pada kelompok Asia yang lebih luas.</p>
        </div>
        <div className="sensitivity-items">
          <div><span>ASEAN · 4 negara</span><strong>{signed(sensitivity.asean?.relative_gap_pp ?? s.relative_gap_pp, 1, ' pp')}</strong></div>
          <div><span>Asia lebih luas · 6 negara</span><strong>{signed(sensitivity.broader_asia?.relative_gap_pp, 1, ' pp')}</strong></div>
        </div>
      </div>
    </>
  );
}

const ASSET_GROUPS = [
  { id: 'ihsg', name: 'IHSG', note: 'Saham Indonesia', color: COLORS.idr },
  { id: 'sp500', name: 'S&P 500', note: 'Saham AS', color: COLORS.peer },
  { id: 'klse', name: 'KLCI', note: 'Saham Malaysia', color: '#678a78' },
  { id: 'nikkei', name: 'Nikkei 225', note: 'Saham Jepang', color: '#6988ad' },
  { id: 'gold_futures_usd', name: 'Emas futures GC=F', note: 'Kontrak COMEX · USD/oz', color: COLORS.gold },
  { id: 'bitcoin_usd', name: 'Bitcoin', note: 'USD per BTC', color: COLORS.btc },
];
function Markets({ market, period, end, start, setPeriod }) {
  const available = ASSET_GROUPS.filter(a => lookupSeries(market, a.id)?.points?.length);
  const [selected, setSelected] = useState(['ihsg', 'sp500']);
  useEffect(() => { setSelected(prev => prev.filter(id => available.some(x => x.id === id)).length ? prev.filter(id => available.some(x => x.id === id)) : available.slice(0, 2).map(x => x.id)); }, [market]);
  const chart = useMemo(() => collectMarketChart(market, selected, period, end, start), [market, selected, period, end, start]);
  const results = ASSET_GROUPS.map(a => ({ ...a, ...getAssetRange(market, a.id, period, end, start) })).filter(a => Number.isFinite(a.change));
  const falling = results.filter(a => a.change < 0).map(a => a.name);
  return (
    <>
      <SectionHead eyebrow="02 / PASAR DUNIA" title="Apa yang terjadi di pasar lain?" description="Saham, emas berjangka, dan Bitcoin memberi konteks suasana pasar. Mereka tidak selalu bergerak searah." aside={<PeriodControl period={period} setPeriod={setPeriod} />} />
      <div className="page-intro"><span className="eyebrow">PERIODE TERPILIH</span><p>{falling.length ? `${falling.length} dari ${results.length} aset yang tersedia turun: ${falling.join(', ')}.` : 'Aset yang tersedia tidak menunjukkan penurunan pada periode ini.'} Pilih kartu untuk membandingkan jalurnya.</p><small>Setiap kartu menyebut tanggal observasi awal dan akhir aset tersebut.</small></div>
      <div className="asset-grid">{ASSET_GROUPS.map(a => { const range = getAssetRange(market, a.id, period, end, start); const ok = Number.isFinite(range.change); return <button key={a.id} disabled={!lookupSeries(market, a.id)?.points?.length} className={`asset-card ${selected.includes(a.id) ? 'selected' : ''}`} onClick={() => setSelected(curr => curr.includes(a.id) ? curr.filter(x => x !== a.id) : [...curr, a.id])}><span className="asset-name"><i style={{ background: a.color }} />{a.name}</span><strong className={tone(range.change)}>{signed(range.change)}</strong><small>{ok ? `${shortDate(range.first)}–${shortDate(range.last)} · ${a.note}` : 'Data belum tersedia'}</small></button>; })}</div>
      <div className="panel"><div className="panel-top"><div><span className="eyebrow">KINERJA RELATIF</span><h3>Pergerakan lintas aset</h3><p>Perubahan persentase sejak awal periode; setiap aset punya tingkat risiko yang berbeda.</p></div></div><ChartFrame empty={!chart.length}><ResponsiveContainer><LineChart data={chart} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}><CartesianGrid vertical={false} stroke="#e9ece9" /><ReferenceLine y={0} stroke="#acb8b4" />{AxisDate({})}{AxisPct({})}<Tooltip content={<ChartTooltip />} />{ASSET_GROUPS.filter(a => selected.includes(a.id)).map(a => <Line key={a.id} type="monotone" dataKey={a.id} name={a.name} stroke={a.color} strokeWidth={a.id === 'ihsg' ? 2.8 : 2} dot={false} connectNulls />)}</LineChart></ResponsiveContainer></ChartFrame><div className="legend below">{ASSET_GROUPS.filter(a => selected.includes(a.id)).map(a => <span key={a.id}><i style={{ background: a.color }} />{a.name}</span>)}</div><div className="panel-foot">Sumber: <a href="https://finance.yahoo.com/" target="_blank" rel="noreferrer">Yahoo Finance <ExternalLink size={12} /></a> · Rentang tiap aset tercantum pada kartu di atas.</div></div>
      <div className="interpretation market-reading"><div><span className="eyebrow">CARA MEMBACA</span><h2>Turun bersama belum tentu satu penyebab.</h2></div><div><p>IHSG dibandingkan dengan indeks saham lain untuk melihat apakah tekanan juga terasa di bursa luar negeri. Emas berjangka dan Bitcoin menunjukkan respons dua aset dengan karakter yang berbeda.</p><p>Harga Bitcoin memakai USD per BTC; GC=F adalah kontrak emas berjangka COMEX dalam USD per troy ounce, bukan emas spot atau harga ritel per gram. Semua perubahan dihitung dari observasi pertama hingga terakhir yang tersedia pada rentang ini.</p></div></div>
    </>
  );
}

function Drivers({ analysis, market, period, setPeriod }) {
  const p = analysis?.periods?.[period];
  const s = p?.summary || {};
  const chart = p?.points || [];
  const idrMap = new Map(lookupSeries(market, 'usdidr')?.points || []);
  const dollarMap = new Map(lookupSeries(market, 'broad_usd')?.points || []);
  const dailyPairs = chart.slice(1).flatMap((point, index) => {
    const previous = chart[index];
    const idrNow = idrMap.get(point.date), idrBefore = idrMap.get(previous.date);
    const usdNow = dollarMap.get(point.date), usdBefore = dollarMap.get(previous.date);
    return [idrNow, idrBefore, usdNow, usdBefore].every(value => Number.isFinite(value) && value > 0)
      ? [{ date: point.date, idr: 100 * Math.log(idrNow / idrBefore), usd: 100 * Math.log(usdNow / usdBefore) }] : [];
  });
  const sameUp = dailyPairs.filter(d => d.usd > 0 && d.idr > 0).length;

  return (
    <>
      <SectionHead eyebrow="03 / INDIKATOR GLOBAL" title="Tekanan global terlihat di mana?" description="Penguatan dolar dan perubahan imbal hasil obligasi AS dapat memengaruhi banyak mata uang sekaligus. Di sini kita lihat apakah waktunya beriringan." aside={<PeriodControl period={period} setPeriod={setPeriod} />} />
      <div className="page-intro"><span className="eyebrow">PANDUAN</span><p>Jika indeks dolar naik, dolar menguat terhadap sekeranjang mata uang. Jika yield obligasi AS naik, imbal hasil untuk investor berubah. Hubungan dengan rupiah tetap perlu dibaca sebagai asosiasi.</p><small>Seri FRED dapat berakhir lebih awal daripada kurs kawasan; tanggal masing-masing ditampilkan di bawah.</small></div>
      <div className="metric-grid two"><Metric label="Broad U.S. Dollar Index" value={signed(s.broad_usd_change_pct)} note={`Perubahan hingga ${dateFmt(s.broad_usd_asof)}`} /><Metric label="US Treasury 10Y" value={signed(s.us10y_change_bp, 0, ' bp')} note={`Perubahan yield hingga ${dateFmt(s.us10y_asof)}`} /></div>
      <div className="panel"><div className="panel-top"><div><span className="eyebrow">RUPIAH DAN DOLAR</span><h3>Pergerakan selama periode terpilih</h3><p>Keduanya ditampilkan sebagai perubahan persentase dari titik awal masing-masing.</p></div><div className="legend"><span><i style={{ background: COLORS.idr }} /> USD/IDR</span><span><i style={{ background: COLORS.dollar }} /> Broad USD</span></div></div><ChartFrame empty={!chart.length}><ResponsiveContainer><LineChart data={chart} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}><CartesianGrid vertical={false} stroke="#e9ece9" /><ReferenceLine y={0} stroke="#acb8b4" />{AxisDate({})}{AxisPct({})}<Tooltip content={<ChartTooltip />} /><Line isAnimationActive={false} dataKey="idr_pct" name="USD/IDR" type="monotone" stroke={COLORS.idr} strokeWidth={2.8} dot={false} connectNulls /><Line isAnimationActive={false} dataKey="broad_usd_pct" name="Broad USD" type="monotone" stroke={COLORS.dollar} strokeWidth={2.2} dot={false} connectNulls /></LineChart></ResponsiveContainer></ChartFrame></div>
      <div className="two-col driver-charts">
        <div className="panel">
          <div className="panel-top"><div><span className="eyebrow">YIELD AS</span><h3>Imbal hasil obligasi 10 tahun</h3><p>Perubahan dari awal periode, basis poin.</p></div></div>
          <ChartFrame empty={!chart.some(row => Number.isFinite(row.us10y_change_bp))} height={270}>
            <ResponsiveContainer>
              <LineChart data={chart} margin={{ top: 10, right: 15, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#e9ece9" />
                <ReferenceLine y={0} stroke="#acb8b4" />
                {AxisDate({})}
                <YAxis tickFormatter={value => `${fmt(value, 0)} bp`} tick={{ fill: '#7c8988', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                <Tooltip content={<ChartTooltip unit=" bp" digits={0} />} />
                <Line isAnimationActive={false} dataKey="us10y_change_bp" name="US 10Y" type="monotone" stroke={COLORS.peer} strokeWidth={2.4} dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="chart-read"><b>Cara membaca</b><p>+50 bp berarti yield naik 0,5 poin persentase. Hari libur pasar obligasi AS dihubungkan agar tren mudah dibaca, tanpa mengisi angka observasi asli.</p></div>
        </div>
        <div className="panel">
          <div className="panel-top"><div><span className="eyebrow">GERAK HARIAN</span><h3>Rupiah × indeks dolar</h3><p>Satu titik = satu pasangan perubahan harian (sentuh titik untuk tanggalnya).</p></div></div>
          <ChartFrame empty={!dailyPairs.length} height={270}>
            <ResponsiveContainer>
              <ScatterChart margin={{ top: 12, right: 18, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#e9ece9" />
                <ReferenceLine x={0} stroke="#acb8b4" />
                <ReferenceLine y={0} stroke="#acb8b4" />
                <XAxis type="number" dataKey="usd" name="Indeks dolar" unit="%" tick={{ fill: '#7c8988', fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis type="number" dataKey="idr" name="USD/IDR" unit="%" width={48} tick={{ fill: '#7c8988', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<ScatterTooltip />} />
                <Scatter isAnimationActive={false} data={dailyPairs} fill={COLORS.idr} fillOpacity={0.68} />
              </ScatterChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="chart-read"><b>Cara membaca</b><p>Kuadran kanan atas berarti dolar luas dan USD/IDR sama-sama naik ({sameUp} dari {dailyPairs.length} hari pengamatan).</p></div>
        </div>
      </div>
      <div className="story-section-heading compact"><div><span className="eyebrow">GERAK HARIAN</span><h2>Seberapa sering arahnya sama?</h2><p>Korelasi membandingkan perubahan dari satu hari ke hari berikutnya. Nilai mendekati +1 berarti sering searah, mendekati −1 berarti sering berlawanan.</p></div></div>
      <div className="two-col explainer-grid"><div className="text-card"><span className="eyebrow">RUPIAH × ASEAN</span><h3>Perubahan harian</h3><strong>{Number.isFinite(s.correlation_idr_peer) ? fmt(s.correlation_idr_peer, 2) : '—'}</strong><p>Dihitung dari {s.correlation_observations_peer ?? '—'} pasangan hari dengan data bersama. Pergerakan searah mendukung gambaran tekanan yang sama, tanpa menetapkan penyebab.</p></div><div className="text-card"><span className="eyebrow">RUPIAH × DOLAR LUAS</span><h3>Perubahan harian</h3><strong>{Number.isFinite(s.correlation_idr_usd) ? fmt(s.correlation_idr_usd, 2) : '—'}</strong><p>Dihitung dari {s.correlation_observations_usd ?? '—'} pasangan hari. Korelasi dapat berubah ketika periode analisis diganti.</p></div></div>
      <div className="inline-explainer"><CircleHelp size={19} /><p>Angka korelasi bukan persentase pengaruh. Kita tidak bisa menyimpulkan “sekian persen pelemahan rupiah disebabkan dunia” hanya dari grafik ini.</p></div>
    </>
  );
}

export default function App() {
  const initialParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initPage = VALID_PAGES.has(initialParams?.get('tab')) ? initialParams.get('tab') : 'overview';
  const initPeriod = VALID_PERIODS.has(initialParams?.get('period')) ? initialParams.get('period') : null;

  const [page, setPage] = useState(initPage);
  const [period, setPeriod] = useState(initPeriod || '3m');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [market, setMarket] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`${import.meta.env.BASE_URL}data/market.json`).then(r => { if (!r.ok) throw new Error('market.json'); return r.json(); }),
      fetch(`${import.meta.env.BASE_URL}data/analysis.json`).then(r => r.ok ? r.json() : null)
    ]).then(([m, a]) => {
      if (!alive) return;
      setMarket(m);
      setAnalysis(a);
      if (!initPeriod) setPeriod(a?.default_period || '3m');
    }).catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', page);
    url.searchParams.set('period', period);
    window.history.replaceState({}, '', url);
  }, [page, period]);

  const handleDownloadCsv = () => {
    const csv = buildSummaryCsv(analysis, market, period);
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `the-arich-research-rupiah-${period}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch (_) {
      setCopiedLink(false);
    }
  };

  const end = analysis?.periods?.[period]?.end || latestDate(market);
  const start = analysis?.periods?.[period]?.start;
  if (error) return <div className="load-screen"><strong>Data belum bisa dimuat</strong><p>Periksa file data hasil pipeline, lalu muat ulang halaman.</p><code>{error}</code></div>;
  if (!market) return <div className="load-screen"><div className="loading-mark">A<span>.</span></div><p>Memuat data pasar…</p></div>;

  const showConclusion = () => {
    setPage('overview');
    setMobileOpen(false);
    window.setTimeout(() => document.getElementById('kesimpulan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  return (
    <div className="app-shell">
      <Sidebar page={page} period={period} setPage={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onConclusion={showConclusion} />
      <main className="main">
        <div className="topbar">
          <button className="icon-button menu-toggle" aria-label="Buka menu" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
          <div className="topbar-path">THE ARICH RESEARCH <span>/</span> {PAGES.find(x => x.id === page)?.label.toUpperCase()}</div>
          <div className="topbar-status"><span className="live-dot" /> Data hingga {dateFmt(end)}</div>
        </div>
        <div className="content">
          {page === 'overview' && (
            <DashboardOverview
              analysis={analysis}
              market={market}
              period={period}
              end={end}
              setPeriod={setPeriod}
              setPage={setPage}
              onDownloadCsv={handleDownloadCsv}
              onCopyLink={handleCopyLink}
              copiedLink={copiedLink}
            />
          )}
          {page === 'peers' && <Peers analysis={analysis} market={market} period={period} end={end} start={start} setPeriod={setPeriod} />}
          {page === 'markets' && <Markets market={market} period={period} end={end} start={start} setPeriod={setPeriod} />}
          {page === 'drivers' && <Drivers analysis={analysis} market={market} period={period} setPeriod={setPeriod} />}
          {page === 'method' && <MethodGuide market={market} analysis={analysis} period={period} setPeriod={setPeriod} />}
          <footer>The Arich Research <span>·</span> Rupiah dan tekanan global <span>·</span> {dateFmt(end)}</footer>
        </div>
      </main>
    </div>
  );
}
