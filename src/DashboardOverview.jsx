import React from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ArrowRight, Check, Copy, Download, Info } from 'lucide-react';
import './dashboard.css';

const PERIODS = [['1m', '1 bulan'], ['3m', '3 bulan'], ['1y', '1 tahun'], ['ytd', 'YTD'], ['all', 'Semua']];
const C = { idr: '#b95035', peers: '#175d54', usd: '#637fad', gold: '#bc8c38', assetNeg: '#586d68', assetPos: '#2b7a69', grid: '#e7e9e4' };

const PEER_DISPLAY = {
  usdidr: 'Indonesia (IDR)',
  idr: 'Indonesia (IDR)',
  usdmyr: 'Malaysia (MYR)',
  usdthb: 'Thailand (THB)',
  usdphp: 'Filipina (PHP)',
  usdsgd: 'Singapura (SGD)',
  usdkrw: 'Korea (KRW)',
  usdinr: 'India (INR)',
};

const ASSET_DISPLAY = {
  ihsg: 'IHSG',
  sp500: 'S&P 500',
  klse: 'KLCI',
  nikkei: 'Nikkei 225',
  bitcoin_usd: 'Bitcoin',
  gold_futures_usd: 'Emas futures',
};

const number = (value, digits = 1) => Number.isFinite(value)
  ? new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value) : '—';
const signed = (value, unit = '%', digits = 1) => Number.isFinite(value)
  ? `${value > 0 ? '+' : ''}${number(value, digits)}${unit}` : '—';
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '—';
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(parsed);
}
const shortDate = value => date(value).replace(/ \d{4}$/, '');
const percent = (last, first) => Number.isFinite(last) && Number.isFinite(first) && first !== 0 ? (last / first - 1) * 100 : null;
const series = (market, id) => market?.series?.find(item => item.id === id)?.points || [];

function TooltipBox({ active, payload, label, unit = '%', digits = 1 }) {
  if (!active || !payload?.length) return null;
  const day = typeof label === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(label) ? label : payload[0]?.payload?.date;
  const spotIdr = payload[0]?.payload?.idr_spot;
  return (
    <div className="dash-tooltip">
      <b>{date(day)}</b>
      {payload.filter(item => Number.isFinite(item.value)).map((item, index) => (
        <div key={`${item.dataKey}-${index}`}>
          <i style={{ background: item.color }} />
          {item.name}
          <strong>{signed(item.value, unit, digits)}</strong>
        </div>
      ))}
      {Number.isFinite(spotIdr) && (
        <div className="dash-tooltip-spot">
          <span>Kurs referensi</span>
          <strong>Rp{number(spotIdr, 0)}</strong>
        </div>
      )}
    </div>
  );
}

function ChartPanel({ index, title, subtitle, foot, children, className = '', legend = [] }) {
  return (
    <section className={`dash-panel ${className}`}>
      <div className="dash-panel-head">
        <span>{index}</span>
        <div><h3>{title}</h3><p>{subtitle}</p></div>
        {legend.length > 0 && (
          <div className="dash-legend">
            {legend.map(item => <span key={item.label}><i style={{ background: item.color }} />{item.label}</span>)}
          </div>
        )}
      </div>
      <div className="dash-chart">{children}</div>
      <p className="dash-panel-foot"><Info size={14} />{foot}</p>
    </section>
  );
}

function BarValueLabel({ x, y, width, height, value, highlight = false }) {
  if (!Number.isFinite(value)) return null;
  const isNeg = value < 0;
  const xPos = isNeg ? Math.min(x, x + width) - 6 : Math.max(x, x + width) + 6;
  return (
    <text
      x={xPos}
      y={y + height / 2 + 3.5}
      textAnchor={isNeg ? 'end' : 'start'}
      fill={highlight ? '#b95035' : '#4a615b'}
      fontSize={10.5}
      fontWeight={700}
    >
      {signed(value)}
    </text>
  );
}

const XDate = () => <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={32} tickLine={false} axisLine={false} tick={{ fill: '#7d8881', fontSize: 10 }} />;
const YPct = ({ unit = '%' }) => <YAxis tickFormatter={value => `${number(value, unit === ' pp' ? 1 : 0)}${unit}`} tickLine={false} axisLine={false} width={52} tick={{ fill: '#7d8881', fontSize: 10 }} />;

export default function DashboardOverview({
  analysis,
  market,
  period,
  end,
  setPeriod,
  setPage,
  onDownloadCsv,
  onCopyLink,
  copiedLink,
}) {
  const active = analysis?.periods?.[period] || {};
  const summary = active.summary || {};
  const idrRateByDate = new Map(series(market, 'usdidr'));
  const points = (active.points || []).map(pt => ({ ...pt, idr_spot: idrRateByDate.get(pt.date) }));
  const idrWindowPts = series(market, 'usdidr').filter(([day]) => (!active.start || day >= active.start) && (!active.end || day <= active.end));
  const idrStartRate = idrWindowPts[0]?.[1];
  const idrEndRate = idrWindowPts.at(-1)?.[1];

  const idr = summary.idr_change_pct;
  const gap = summary.relative_gap_pp;
  const peers = active.peer_changes || [];
  const peerCount = summary.peer_count || peers.length;
  const weaker = summary.peer_weaker_count ?? peers.filter(item => item.change_pct > 0).length;
  const ranks = [
    { name: PEER_DISPLAY.idr, value: idr, id: 'idr' },
    ...peers.map(item => ({ name: PEER_DISPLAY[item.id] || item.label, value: item.change_pct, id: item.id })),
  ].filter(item => Number.isFinite(item.value)).sort((a, b) => b.value - a.value);

  const assets = (active.assets || []).map(item => ({
    name: ASSET_DISPLAY[item.id] || item.label,
    value: item.change_pct,
    id: item.id,
    start: item.start,
    end: item.end,
  })).filter(item => Number.isFinite(item.value)).sort((a, b) => b.value - a.value);

  const spot = series(market, 'gold_spot_recent_usd').filter(([day]) => day <= end);
  const gold = series(market, 'gold_futures_usd').filter(([day]) => day <= end);
  const latestGold = gold.at(-1);
  const goldYear = gold.filter(([day]) => day >= `${Number(end.slice(0, 4)) - 1}-${end.slice(5)}`);
  const goldPeak = goldYear.length ? Math.max(...goldYear.map(([, value]) => value)) : null;
  const goldLowPoint = goldYear.length ? goldYear.reduce((lowest, item) => item[1] < lowest[1] ? item : lowest) : null;
  const goldLow = goldLowPoint?.[1];
  const drawdown = latestGold && goldPeak ? percent(latestGold[1], goldPeak) : null;
  const goldTrend = gold.filter(([day]) => day >= active.start).map(([day, value]) => ({ date: day, value }));
  const spotLatest = spot.at(-1);

  const nominalRange = Number.isFinite(idrStartRate) && Number.isFinite(idrEndRate)
    ? `Rp${number(idrStartRate, 0)} → Rp${number(idrEndRate, 0)}`
    : 'Naik = rupiah melemah';

  const finding = peerCount
    ? `Rupiah ${idr > 0 ? 'melemah' : 'menguat'} ${number(Math.abs(idr))}% (${nominalRange}). ${weaker}/${peerCount} pembanding ASEAN ikut melemah; selisih rupiah ${signed(gap, ' pp')}.`
    : 'Perbandingan kurs kawasan belum tersedia.';
  const sharedPressure = peerCount && weaker > peerCount / 2;
  const conclusionTitle = sharedPressure
    ? gap > 0.25 ? 'Dua-duanya terlihat: tekanan kawasan dan rupiah yang tertinggal.' : 'Tekanan kawasan terlihat; jarak rupiah relatif kecil.'
    : gap > 0.25 ? 'Rupiah melemah lebih jauh tanpa pelemahan kawasan yang luas.' : 'Arah rupiah dan kawasan tidak seragam.';
  const regionalRead = peerCount
    ? `${weaker} dari ${peerCount} mata uang ASEAN pembanding melemah terhadap USD. ${sharedPressure ? 'Tekanan terlihat di kawasan.' : 'Pelemahannya tidak serentak.'}`
    : 'Data pembanding kawasan belum lengkap.';
  const relativeRead = Number.isFinite(gap)
    ? gap > 0.25 ? `Rupiah melemah ${number(gap)} poin persentase lebih besar dari median pembanding.`
      : gap < -0.25 ? `Rupiah bergerak ${number(Math.abs(gap))} poin persentase lebih baik dari median pembanding.`
        : 'Pergerakan rupiah dekat dengan median pembanding.'
    : 'Selisih relatif belum tersedia.';
  const dollarRead = Number.isFinite(summary.broad_usd_change_pct)
    ? `Indeks dolar luas berubah ${signed(summary.broad_usd_change_pct)} hingga ${date(summary.broad_usd_asof)}. Ini konteks tambahan, bukan taksiran sebab.`
    : 'Indeks dolar luas belum tersedia untuk rentang ini.';
  const rank = summary.idr_rank_weakness;
  const groupSize = peerCount + 1;
  const publicClaim = Number.isFinite(idr) && idr > 0
    ? `Ya untuk kurs: USD/IDR berubah ${signed(idr)} (${nominalRange}). Rupiah berada di urutan ${rank || '—'} dari ${groupSize} mata uang jika diurutkan dari yang paling melemah.`
    : 'Kurs pada periode ini tidak menunjukkan pelemahan rupiah; periksa kembali rentang waktunya.';
  const globalClaim = sharedPressure
    ? `Ada tekanan bersama: ${weaker}/${peerCount} pembanding melemah. Rupiah bergerak ${signed(gap, ' pp')} lebih jauh dari median mereka; ini petunjuk perbedaan, belum bukti penyebabnya.`
    : `Tidak tampak pelemahan kawasan yang luas: hanya ${weaker}/${peerCount} pembanding melemah. Narasi “semua ikut turun” tidak cocok untuk periode ini.`;
  const periodRows = PERIODS.map(([key, label]) => ({ key, label, data: analysis?.periods?.[key] })).filter(row => row.data?.summary);

  return (
    <div className="dash-overview">
      <div className="dash-heading">
        <div>
          <span className="dash-kicker">THE ARICH RESEARCH / LAPORAN 01</span>
          <h1>Rupiah: tekanan global atau risiko Indonesia<span>?</span></h1>
          <p>Apakah tekanan rupiah mengikuti kawasan, atau bergerak lebih jauh? Jelajahi perubahan kurs, indikator global, dan pasar lain pada rentang yang sama.</p>
        </div>
        <div className="dash-period">
          <span>PERIODE ANALISIS</span>
          <div role="group" aria-label="Pilih periode">
            {PERIODS.map(([key, label]) => (
              <button key={key} className={key === period ? 'active' : ''} onClick={() => setPeriod(key)}>{label}</button>
            ))}
          </div>
          <small>{date(active.start)} — {date(active.end)} · {active.observations || '—'} observasi kurs bersama</small>
          <div className="dash-actions">
            <button type="button" className="dash-action-btn" onClick={onDownloadCsv}>
              <Download size={13} /> Unduh CSV
            </button>
            <button type="button" className="dash-action-btn" onClick={onCopyLink}>
              {copiedLink ? <Check size={13} /> : <Copy size={13} />} {copiedLink ? 'Tautan disalin' : 'Salin tautan'}
            </button>
          </div>
        </div>
      </div>

      <div className="dash-answer">
        <span>JAWABAN SINGKAT</span>
        <strong>{finding}</strong>
        <button onClick={() => setPage('method')}>Bagaimana dihitung <ArrowRight size={16} /></button>
      </div>

      <div className="dash-kpis">
        <div>
          <span>USD/IDR</span>
          <strong>{signed(idr)}</strong>
          <small>{nominalRange}</small>
        </div>
        <div>
          <span>Median 4 ASEAN</span>
          <strong>{signed(summary.peer_median_change_pct)}</strong>
          <small>MYR · THB · PHP · SGD</small>
        </div>
        <div className="emphasis">
          <span>Selisih rupiah</span>
          <strong>{signed(gap, ' pp')}</strong>
          <small>IDR dikurangi median</small>
        </div>
        <div>
          <span>Melemah bersama</span>
          <strong>{weaker}/{peerCount || '—'}</strong>
          <small>Mata uang pembanding</small>
        </div>
        <div>
          <span>Indeks dolar luas</span>
          <strong>{signed(summary.broad_usd_change_pct)}</strong>
          <small>Terakhir {date(summary.broad_usd_asof)}</small>
        </div>
      </div>

      <div className="dash-grid">
        <ChartPanel
          index="01 / KURS"
          title="Rupiah dan kawasan"
          subtitle={`Perubahan kumulatif sejak ${date(active.start)} · USD/IDR ${nominalRange}`}
          foot="Garis di atas nol berarti mata uang lokal melemah terhadap USD. Jarak garis menunjukkan selisih kinerja, bukan penyebab."
          className="wide"
          legend={[{ label: 'Rupiah (IDR)', color: C.idr }, { label: 'Median 4 ASEAN', color: C.peers }]}
        >
          {points.length ? (
            <ResponsiveContainer>
              <LineChart data={points} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={C.grid} />
                <ReferenceLine y={0} stroke="#aebbb1" />
                {XDate()}{YPct({})}
                <Tooltip content={<TooltipBox />} />
                <Line isAnimationActive={false} type="monotone" dataKey="idr_pct" name="Rupiah" stroke={C.idr} strokeWidth={2.8} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="peer_median_pct" name="Median ASEAN" stroke={C.peers} strokeWidth={2.4} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : null}
        </ChartPanel>

        <ChartPanel
          index="02 / PERINGKAT"
          title="Siapa melemah paling besar?"
          subtitle="Perubahan kurs per negara terhadap USD"
          foot="Angka positif menunjukkan depresiasi terhadap dolar; negatif berarti penguatan."
        >
          {ranks.length ? (
            <ResponsiveContainer>
              <BarChart data={ranks} layout="vertical" margin={{ top: 6, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid horizontal={false} stroke={C.grid} />
                <XAxis
                  type="number"
                  padding={{ left: 0, right: 54 }}
                  tickFormatter={v => `${number(v, 0)}%`}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7d8881', fontSize: 10 }}
                />
                <YAxis type="category" dataKey="name" width={128} tickLine={false} axisLine={false} tick={{ fill: '#4b6056', fontSize: 11 }} />
                <Tooltip formatter={value => signed(value)} />
                <Bar isAnimationActive={false} dataKey="value" radius={[0, 3, 3, 0]}>
                  {ranks.map(item => <Cell key={item.id} fill={item.id === 'idr' ? C.idr : C.peers} />)}
                  <LabelList
                    dataKey="value"
                    content={props => (
                      <BarValueLabel
                        {...props}
                        highlight={ranks[props.index]?.id === 'idr'}
                      />
                    )}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : null}
        </ChartPanel>

        <ChartPanel
          index="03 / SELISIH"
          title="Kapan jaraknya terbuka?"
          subtitle="Rupiah minus median ASEAN, poin persentase"
          foot="Di atas nol: rupiah melemah lebih besar sejak tanggal awal yang dipilih."
        >
          {points.length ? (
            <ResponsiveContainer>
              <AreaChart data={points} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="gapFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={C.idr} stopOpacity=".20" />
                    <stop offset="100%" stopColor={C.idr} stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={C.grid} />
                <ReferenceLine y={0} stroke="#aebbb1" />
                {XDate()}{YPct({ unit: ' pp' })}
                <Tooltip content={<TooltipBox unit=" pp" />} />
                <Area isAnimationActive={false} type="monotone" dataKey="relative_gap_pp" name="Selisih rupiah" stroke={C.idr} strokeWidth={2.5} fill="url(#gapFill)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : null}
        </ChartPanel>

        <ChartPanel
          index="04 / DOLAR"
          title="Tekanan dolar AS"
          subtitle="Indeks dolar luas dan USD/IDR, basis 0%"
          foot={`Indeks dolar tersedia hingga ${date(summary.broad_usd_asof)}; hari tanpa observasi ditampilkan sebagai celah.`}
          legend={[{ label: 'USD/IDR', color: C.idr }, { label: 'Indeks dolar', color: C.usd }]}
        >
          {points.length ? (
            <ResponsiveContainer>
              <LineChart data={points} margin={{ top: 12, right: 15, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={C.grid} />
                <ReferenceLine y={0} stroke="#aebbb1" />
                {XDate()}{YPct({})}
                <Tooltip content={<TooltipBox />} />
                <Line isAnimationActive={false} type="monotone" dataKey="idr_pct" name="USD/IDR" stroke={C.idr} strokeWidth={2.3} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="broad_usd_pct" name="Indeks dolar" stroke={C.usd} strokeWidth={2.3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : null}
        </ChartPanel>

        <ChartPanel
          index="05 / PASAR"
          title="Aset lain bergerak bagaimana?"
          subtitle="Perubahan harga dalam periode terpilih (IHSG disorot)"
          foot="Tanggal awal dan akhir tiap aset dapat berbeda. Emas di sini adalah kontrak berjangka GC=F, bukan emas spot."
          className="wide"
          legend={[
            { label: 'IHSG (Domestik)', color: C.idr },
            { label: 'Aset global naik', color: C.assetPos },
            { label: 'Aset global turun', color: C.assetNeg },
          ]}
        >
          {assets.length ? (
            <ResponsiveContainer>
              <BarChart data={assets} layout="vertical" margin={{ top: 6, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid horizontal={false} stroke={C.grid} />
                <ReferenceLine x={0} stroke="#9eb0a9" />
                <XAxis
                  type="number"
                  padding={{ left: 54, right: 54 }}
                  tickFormatter={v => `${number(v, 0)}%`}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7d8881', fontSize: 10 }}
                />
                <YAxis type="category" dataKey="name" width={108} tickLine={false} axisLine={false} tick={{ fill: '#4b6056', fontSize: 11 }} />
                <Tooltip formatter={(value, _name, item) => [`${signed(value)} · ${date(item.payload.start)}–${date(item.payload.end)}`, 'Perubahan']} />
                <Bar isAnimationActive={false} dataKey="value" radius={[0, 3, 3, 0]}>
                  {assets.map(item => (
                    <Cell
                      key={item.id}
                      fill={item.id === 'ihsg' ? C.idr : item.value >= 0 ? C.assetPos : C.assetNeg}
                    />
                  ))}
                  <LabelList
                    dataKey="value"
                    content={props => (
                      <BarValueLabel
                        {...props}
                        highlight={assets[props.index]?.id === 'ihsg'}
                      />
                    )}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : null}
        </ChartPanel>

        <section className="dash-panel gold-panel">
          <div className="dash-panel-head">
            <span>06 / EMAS</span>
            <div><h3>Harga emas yang mana?</h3><p>Kontrak berjangka COMEX · USD per troy ounce</p></div>
          </div>
          <div className="gold-stats">
            <div><span>GC=F snapshot</span><strong>US${latestGold ? number(latestGold[1], 0) : '—'}</strong><small>{date(latestGold?.[0])}</small></div>
            <div><span>Dari puncak 1 tahun</span><strong>{signed(drawdown)}</strong><small>Rentang US${number(goldLow, 0)}–{number(goldPeak, 0)}</small></div>
          </div>
          <div className="dash-chart gold-chart">
            {goldTrend.length ? (
              <ResponsiveContainer>
                <LineChart data={goldTrend} margin={{ top: 8, right: 18, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke={C.grid} />
                  {XDate()}
                  <YAxis
                    domain={([minimum, maximum]) => [Math.floor((minimum - 100) / 100) * 100, Math.ceil((maximum + 100) / 100) * 100]}
                    tickFormatter={v => number(v, 0)}
                    width={55}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#7d8881', fontSize: 10 }}
                  />
                  <Tooltip formatter={v => [`US$${number(v, 0)}/oz`, 'GC=F']} labelFormatter={date} />
                  <Line isAnimationActive={false} type="monotone" dataKey="value" stroke={C.gold} strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : null}
          </div>
          <p className="gold-spot-note">
            Cek silang spot XAU/USD: <b>{spotLatest ? `US$${number(spotLatest[1], 0)}/oz` : 'belum tersedia'}</b> pada {date(spotLatest?.[0])}. Seri spot tersedia sejak {date(market?.series?.find(item => item.id === 'gold_spot_recent_usd')?.first_party_from)}. GC=F sempat ke US${number(goldLow, 0)} pada {date(goldLowPoint?.[0])}; itu bukan nilai terakhir.
          </p>
        </section>
      </div>

      <section className="conclusion-section" id="kesimpulan" aria-labelledby="conclusion-title">
        <div className="conclusion-heading">
          <span>KESIMPULAN / PERIODE TERPILIH</span>
          <h2 id="conclusion-title">{conclusionTitle}</h2>
          <p>{date(active.start)} sampai {date(active.end)} · Kesimpulan berubah mengikuti pilihan periode di atas.</p>
        </div>
        <div className="conclusion-evidence">
          <div><span>01 · ARAH KAWASAN</span><strong>{weaker}/{peerCount || '—'}</strong><p>{regionalRead}</p></div>
          <div><span>02 · JARAK RUPIAH</span><strong>{signed(gap, ' pp')}</strong><p>{relativeRead}</p></div>
          <div><span>03 · KONTEKS DOLAR</span><strong>{signed(summary.broad_usd_change_pct)}</strong><p>{dollarRead}</p></div>
        </div>
        <div className="claim-check">
          <div className="claim-check-head"><span>MEMERIKSA KLAIM PUBLIK</span><h3>Jadi, sentimennya benar?</h3><p>Jawabannya bergantung pada klaim yang dimaksud.</p></div>
          <div className="claim-grid">
            <article><span className="claim-state supported">DIDUKUNG UNTUK KURS</span><h4>“Rupiah memang tertekan”</h4><p>{publicClaim}</p></article>
            <article><span className="claim-state partial">TIDAK SEPENUHNYA</span><h4>“Ini cuma karena dunia”</h4><p>{globalClaim}</p></article>
            <article><span className="claim-state unknown">BELUM TERUJI</span><h4>“Presiden penyebabnya”</h4><p>Selisih kurs tidak mengidentifikasi keputusan atau aktor penyebab. Data ini tidak bisa membuktikan ataupun membebaskan satu pihak.</p></article>
            <article><span className="claim-state unknown">DI LUAR CAKUPAN</span><h4>“Hidup rakyat makin berat”</h4><p>Rasa berat itu nyata sebagai pengalaman, tetapi dashboard kurs tidak mengukur pendapatan riil, harga kebutuhan, pekerjaan, atau survei rumah tangga.</p></article>
          </div>
        </div>
        <div className="window-check">
          <div><span>UJI RENTANG WAKTU</span><h3>Apakah jawabannya konsisten?</h3><p>Angka berubah ketika awal perbandingan digeser. Klik periode untuk melihat grafiknya.</p></div>
          <div className="window-table-wrap">
            <table>
              <thead><tr><th>Periode</th><th>Rupiah</th><th>ASEAN melemah</th><th>Selisih</th></tr></thead>
              <tbody>
                {periodRows.map(row => (
                  <tr key={row.key} className={row.key === period ? 'active' : ''}>
                    <td><button onClick={() => { setPeriod(row.key); document.getElementById('kesimpulan')?.scrollIntoView({ block: 'start' }); }}>{row.label}</button></td>
                    <td>{signed(row.data.summary.idr_change_pct)}</td>
                    <td>{row.data.summary.peer_weaker_count}/{row.data.summary.peer_count}</td>
                    <td>{signed(row.data.summary.relative_gap_pp, ' pp')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <details className="conclusion-detail">
          <summary>Apa batas dari kesimpulan ini?</summary>
          <div>
            <p>Selisih terhadap median adalah <b>kinerja relatif</b>, belum ukuran kontribusi kausal faktor domestik. Uji kelompok Asia yang lebih luas memberi selisih {signed(active.sensitivity?.broader_asia?.relative_gap_pp, ' pp')}, tetapi pilihan pembanding tetap memengaruhi hasil.</p>
            <p>Untuk menilai penyebab dan beban rumah tangga, riset berikutnya perlu data aliran modal, permintaan valas, kebijakan, inflasi, upah riil, dan pengeluaran keluarga. <a href="https://www.bi.go.id/id/publikasi/ruang-media/pidato-dewan-gubernur/Documents/Pidato_PTBI_2026_en.pdf" target="_blank" rel="noreferrer">Bank Indonesia juga mencatat tekanan global dan arus modal keluar pada akhir September 2026.</a> Lihat <button onClick={() => setPage('method')}>Data & metode <ArrowRight size={14} /></button> untuk rumus dan sumber angka dashboard.</p>
          </div>
        </details>
      </section>

      <div className="dash-bottom">
        <div><span className="dash-kicker">BAGAIMANA MEMBACA</span><h2>Tiga langkah sebelum menarik kesimpulan</h2></div>
        <ol>
          <li><b>Pilih periode.</b> Hasil 1 bulan dapat berbeda dari 1 tahun.</li>
          <li><b>Bandingkan arah dan jarak.</b> Berapa negara ikut melemah, lalu berapa jauh rupiah dari median?</li>
          <li><b>Cek indikator lain.</b> Pergerakan bersama adalah petunjuk, bukan pembagian sebab yang pasti.</li>
        </ol>
        <button onClick={() => setPage('method')}>Buka data & metode <ArrowRight size={16} /></button>
      </div>
    </div>
  );
}
