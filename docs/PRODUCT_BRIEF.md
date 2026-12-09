# Rupiah Under Pressure — product brief

## Audience and question

This public dashboard is for Indonesian readers who want to understand whether a period of rupiah weakness coincided with broader market pressure. Its primary question is: **How did the rupiah move relative to comparable currencies over the same dates?**

The opening view must answer that question with a dated observation, a currency comparison, and a plain-language explanation of what the comparison can and cannot establish.

## Interface decisions

- Desktop: a compact left sidebar with Overview, Rupiah vs Peers, Global Markets, What Drives It?, and Data & Method.
- Mobile: the sidebar collapses to an accessible menu. The principal chart and its conclusion appear before secondary controls.
- Restrained editorial style: readable typography, generous spacing, one visual emphasis color for Indonesia, neutral peers, and semantic colors only when direction matters.
- Every chart shows its unit, period, source, and observation date. Labels should be understandable without relying on hover.
- Currency moves are shown in percentage terms with a consistent direction convention. Avoid comparing raw IDR, MYR, and THB levels.
- Keep gold and Bitcoin in market context, not in the attribution calculation unless a justified method is added.
- No decorative KPI grids, stock photography, neon gradients, fake live status, or claims that a correlation proves a political cause.

## Analytical contract

1. Align observations on common dates and document missing dates. Do not fill holidays with invented prices.
2. Express all currency series as local units per USD before deriving returns. State that an increase means local currency depreciation.
3. Calculate an equal-country peer median and the difference between IDR and that median for a selected window.
4. Report sensitivity to country set and time window. Use global USD and Treasury variables as diagnostic associations, not causal shares.
5. Date-lock every narrative claim to the underlying snapshot. If an asset rises over the chosen period, say so.

## Deliverables

- Reproducible acquisition and analysis scripts with source notes.
- Responsive dashboard built from real historical observations.
- README with setup and data update instructions.
- Methodology and limitations readable from the dashboard.
- LinkedIn-ready concise summary and visual export guidance after the results are known.
