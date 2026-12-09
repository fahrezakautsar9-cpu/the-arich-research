# Methodology

## Quick reading guide

- **USD/IDR naik** berarti perlu lebih banyak rupiah untuk membeli satu dolar; rupiah melemah terhadap dolar.
- **Peer median** ialah nilai tengah perubahan kurs empat negara pembanding ASEAN: Malaysia, Thailand, Filipina, dan Singapura.
- **Relative gap +2 percentage points** berarti rupiah melemah sekitar 2 poin persentase lebih besar dari median pembanding pada periode yang dipilih. Angka ini bukan ukuran dampak kebijakan dalam negeri.
- **Peer breadth 4/4** berarti keempat mata uang pembanding juga melemah terhadap dolar pada periode itu. Besarnya pelemahan tetap perlu dibandingkan.
- **Periode memengaruhi jawaban.** Hasil satu bulan dapat berbeda dari hasil satu atau tiga tahun; pilih periode sebelum menarik kesimpulan.

## Research question

When the rupiah weakens against the US dollar, do comparable Asian currencies also weaken? How far does rupiah performance diverge from theirs? This is a descriptive market comparison, not a causal estimate of the effect of a president or a policy.

## Scope of the public-claim verdict

The conclusion checks four distinct claims. “The rupiah is under pressure” is tested by the percentage change in USD/IDR. “It is only a global shock” is tested descriptively by the number of peers that weakened and the rupiah's gap versus their median, across multiple time windows. A shared direction supports common pressure; rupiah underperformance shows the common shock is not a complete description of its relative move. Neither statistic identifies how much of the gap was caused by domestic policy, capital flows, or other factors.

“The president caused it” cannot be confirmed or ruled out by this dashboard. “Households are struggling” is also outside this market-data test. That question requires household surveys, real wages, employment, and prices of essentials, ideally broken down by income group and region. The dashboard's verdict on the rupiah must not be presented as a verdict on people's lived experience.

## Data definitions

The core dataset uses observed daily USD/IDR, USD/MYR, USD/THB, USD/PHP, and USD/SGD quotes derived from European Central Bank euro reference rates through the Frankfurter API. These are daily reference rates, not Bank Indonesia JISDOR or intraday spot quotes. All five are expressed as local currency units per US dollar. A positive percentage change therefore indicates local currency depreciation against USD. The source and observation period for each series are documented in `data/SOURCES.md` and displayed on the dashboard.

The broad US dollar index and the US 10-year Treasury yield are supporting global indicators. IHSG, other stock indexes, gold, and Bitcoin are market context. Their prices are not used to calculate the rupiah peer benchmark.

## Comparison

For each window (30 days, 90 days, 365 days, year to date, and all available observations), the first date observed in IDR and all four default peers is the base date. Each exchange rate's cumulative percentage change is `100 × (rate_today / rate_base − 1)`. The peer benchmark at each date is the median of the cumulative changes for MYR, THB, PHP, and SGD. The rupiah's relative gap is its cumulative change minus that peer median, measured in percentage points.

This gap is an intuitive comparison, not a statistically identified "domestic effect." Peers have distinct monetary policies, economies, and market structures. We use a median to reduce the influence of one extreme peer. The dashboard makes the individual peer performance visible so users can judge the benchmark. It also reports how many peers depreciated (positive change), which peer performed best and worst, and the rupiah's rank by depreciation within this five-currency group.

As a sensitivity check, the same comparison is repeated after adding South Korea's won and India's rupee. This broader group can have different first and last observed dates, which are reported beside its result. If a required series is unavailable, the sensitivity result is omitted rather than estimated.

## Association with global indicators

The dashboard reports Pearson correlations between coincident daily log changes in USD/IDR and (a) the median daily log change of the four default peer FX rates and (b) the broad US dollar index. At least 20 paired returns are required; otherwise the correlation is omitted. These statistics describe synchronized movement. They cannot determine direction of causality, policy responsibility, or a precise fraction of depreciation caused by global conditions.

The US 10-year yield is shown as basis-point change from the first observed value in each window. The broad dollar index is shown as percentage change. Their latest observation dates are reported separately because they can lag the FX series. Neither is called a causal driver based on a chart alone.

## Date handling and limitations

FX comparisons use only dates with actual observations in IDR and all four default peer series; missing dates are not forward-filled. Global indicators appear only on their own observed dates. A 30-day selection means the last 30 calendar days, with base and end dates set to the first and last common market observations inside that range. Daily closes across markets can occur in different time zones, so same-date correlation is approximate. Public data can be revised, and an archived extraction date is provided.

The dashboard also shows each available asset's percentage price change within the selected window, with its own observed start and end dates. Equity index levels are in their local currencies; Bitcoin and gold futures are quoted in USD. These contextual changes are not combined into a single benchmark and do not establish a common cause.

## Gold: contract versus spot

The longer gold chart uses Yahoo Finance `GC=F`, a continuous front-month COMEX gold futures quote in USD per troy ounce. It can move around contract rolls and does not equal a physical spot quote, a retail Indonesian price, or a price per gram. Its latest observation should be called a vendor snapshot because a subsequent refresh can revise that date's value. The dashboard separately displays a recent XAU/USD spot cross-check from XAUS. Only observations since that API's reported `first_party_from` date are retained; its older mixed-provider backfill is excluded. The two gold sources are never spliced into one line. The one-year high, low, and peak-to-current drawdown use `GC=F` alone.

A statement that gold is “down” needs a comparison point. The current level can rise from a recent low while remaining below a previous one-year peak. The dashboard reports the latest observed level, low, high, date, and selected-window change so that these claims can be checked independently.

Potential extensions after the first release include more peers, local policy and capital-flow indicators, lag analysis, and event studies. Any such extension needs its own assumptions and does not turn the descriptive benchmark into causal proof.
