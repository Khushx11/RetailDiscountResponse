# Retail Discount Response

<!-- hosted-project-site -->
[Open the hosted app](https://khushx11-retail-discount-response.vercel.app/) · Interactive LightGBM and neural model replay
<!-- /hosted-project-site -->

The hosted calculator executes both models for the first eligible historical test context. The two seed-zero weights were retrained from the bundled inputs and matched their individual SHA-256 entries in [the original manifest](docs/results/replay.sha256). The browser evaluates the remaining tree splits and monotone slopes after folding fixed context features. The full local archive remains separate. All 122 browser forecasts matched the Python checkpoints within 0.00001 units. These scenarios are not causal estimates.

After building features as described below, run `python refit_hosted.py`, `python export_hosted.py` and `node verify_hosted.cjs` to reproduce the hosted engine.

**Next-week fashion sales forecasting with markdown sensitivity and historical support checks.**

Project by Khush Bhavin Maru · COMP5064 / PAIML2.

![Python](https://img.shields.io/badge/Python-forecasting-3E6F6A) ![LightGBM](https://img.shields.io/badge/LightGBM-Tweedie-6E1F2B) ![PyTorch](https://img.shields.io/badge/PyTorch-neural_models-85766D) ![HTML, CSS and JavaScript](https://img.shields.io/badge/HTML%2FCSS%2FJS-dashboard-51443F)

[Dashboard](#dashboard) · [Results](#results) · [Reproduction](#reproduce)

**67.48% WAPE** on a chronological retrospective test. The dashboard compares model errors, checks historical markdown coverage and replays two fitted checkpoints. Markdown curves describe model response at fixed inputs.

<img src="docs/demo/preview.png" width="760" alt="Retail Discount Response dashboard showing model comparison, markdown coverage and replay panels.">

*The dashboard combines historical model comparison, markdown support checks and a local checkpoint replay.*

The study forecasts next-week observed sales on **1,175,350 product–store–week rows**. LightGBM Tweedie had the lowest mean WAPE among the evaluated models at **67.48% on 405,992 retrospective test rows**, an improvement of **29.83 percentage points** over the last-week sales baseline. [Run-level results](docs/results/results.csv) · [Chronological evaluation protocol](docs/experiments.md)

*The clothing photograph is illustrative and does not depict a dataset record.*

## At a glance

| Item | Detail |
| --- | --- |
| Task | Next-week observed unit sales |
| Unit | Product–store–week |
| Dataset | [VISUELLE 2.0 · Nuna Lie](datasets/visuelle2/) |
| Feature table | 1,175,350 rows · 34 columns |
| Chronological split | 578,053 training · 191,305 validation · 405,992 retrospective test |
| Leading model in this comparison | LightGBM Tweedie |
| Retrospective test WAPE | 67.48% · three-seed mean |
| Last-week baseline WAPE | 97.31% |
| Dashboard | Local browser app on port 8002 |

## What the project answers

| Question | Evidence | Interpretation |
| --- | --- | --- |
| Which model forecasts observed sales most accurately? | [Historical ranking](#results) | LightGBM Tweedie had the lowest mean WAPE among the evaluated models. |
| How sensitive is performance to the inputs? | [Feature ablations](docs/figures/ablations.png) | Retraining with stock or discount features removed changes forecast error. |
| How does the model respond to a different markdown? | [61-point discount sweep](#checkpoint-replay) | Each curve measures fitted-model response at fixed inputs. Causal effects remain unestimated. |

Forecast error measures how closely predictions match recorded sales. Establishing how a markdown changes sales requires a separate causal study.

## Dashboard

The browser workspace shows the chronological split, four selected model results with per-seed WAPE, and the seven tested markdown coverage levels. It uses committed aggregates in a standard checkout. With the verified local archive, it adds a checkpoint replay with a slider, accessible values table and CSV export.

<img src="docs/demo/forecast-coverage.png" width="900" alt="Forecast accuracy cards and model bars with seed ranges above the seven-level markdown coverage chart.">

*Historical forecast comparison and markdown coverage in aggregate mode.*

<img src="docs/demo/locked-replay.png" width="520" alt="Locked replay card showing that the local evidence archive is required and linking to the reproduction guide.">

*The replay panel explains the archive requirement while the aggregate study remains available.*

Run the aggregate dashboard using the **Python standard library**, then open <http://127.0.0.1:8002>.

```bash
python portfolio_demo.py
```

Run the archive-backed mode from the same repository root:

```bash
python portfolio_demo.py --evidence /path/to/COMP5064_Evidence
```

Replay checks the archive against [`replay.sha256`](docs/results/replay.sha256) before loading the checkpoints. [Earlier interface · 14 s walkthrough](https://raw.githubusercontent.com/Khushx11/RetailDiscountResponse/main/docs/demo/walkthrough.mp4)

## Results

<img src="docs/figures/wape-comparison.png" width="880" alt="Horizontal bar chart comparing WAPE across four forecasting methods, with LightGBM Tweedie lowest at 67.48%.">

*Four selected methods on the same 405,992-row retrospective test. The conservative-input run is included in the table below.*

| Model | WAPE | Notes |
| --- | ---: | --- |
| **LightGBM Tweedie** | **67.48%** | Lowest mean WAPE · three-seed mean |
| Poisson MLP | 69.50% | Neural baseline · three-seed mean |
| Monotone piecewise network | 72.92% | Constrained markdown response · three-seed mean |
| Last-week sales baseline | 97.31% | Deterministic reference |
| Conservative-input tree | 76.31% | Single run · target-week discount inputs and Google Trends removed |

**WAPE** divides total absolute forecast error by total observed units. A score of **67.48%** means about **67.5 units of summed absolute error per 100 units sold** across the retrospective test rows. LightGBM Tweedie improved on the last-week baseline by **29.83 percentage points**. [Full ranking and seed spread](docs/results/summary.csv) · [Individual runs](docs/results/results.csv)

## Historical markdown coverage

<img src="docs/figures/markdown-coverage.png" width="880" alt="Bar chart of historical markdown coverage across seven discounts. The pattern is uneven and peaks at 81.29% outside the threshold at 60% off.">

*Share of sampled contexts outside the validation distance threshold at each supplied markdown.*

| Markdown | Share outside threshold |
| --- | ---: |
| 0% | 11.95% |
| 10% | 21.85% |
| 20% | 16.49% |
| 30% | 13.61% |
| 40% | 43.07% |
| 50% | 19.78% |
| **60%** | **81.29%** |

These percentages describe **10,000 sampled historical test contexts**. The individual replay case has no separate coverage estimate. At 60% off, substantially more contexts fall outside the threshold than at 10% off, so extrapolation beyond comparable history is more common. [Coverage data](docs/results/joint_support.csv) · [Coverage calculation](work/final_report/robust/support.py)

## Checkpoint replay

<img src="docs/demo/replay.png" width="640" alt="Replay for product 5152 at store 18, with a separate observed sale marker at 0% and model forecasts of 1.48 and 2.28 units at the selected 30% markdown.">

*Two fitted models evaluated across 61 discount settings for one historical context.*

The replay uses **product 5152, store 18, week beginning 6 May 2019**. The historical record shows **one unit sold at 0% off**, marked by a separate diamond. At the default **30%** scenario, LightGBM Tweedie forecasts **1.48 units** and the monotone piecewise network forecasts **2.28 units**.

The replay holds product, store and the other inputs fixed and re-scores both fitted checkpoints from **0% through 60%** in one-percentage-point increments. The plotted lines measure model sensitivity. Causal sales effects remain unestimated. [Replay implementation](work/final_report/robust/scenario_grid.py) · [Archive manifest](docs/results/replay.sha256)

## Forecasting pipeline

```mermaid
flowchart LR
    A["Source CSVs"] --> B["Build forecast-time features"]
    B --> C["Split chronologically"]
    C --> D["Train candidate models"]
    D --> E["Select on validation"]
    E --> F["Score the retrospective test"]
    F --> G["Publish dashboard aggregates"]
```

*Data and model outputs flow from the source CSVs to the published dashboard.*

- Exclude cross-store aggregates that could use later information.
- Check that outcome windows separate cleanly at partition boundaries.
- Estimate start-of-week stock from earlier sales and deliveries. Exclude realised deliveries from the forecast week.
- Treat the target-week discount as a supplied scenario input. A forecast using the actual plan requires that plan to be available at prediction time.

[Feature builder](outputs/COMP5064_Demo_and_Results/src/build_features.py) · [Timing tests](outputs/COMP5064_Demo_and_Results/src/test_timing.py) · [Study plan](docs/results/plan.json)

## Evaluation and limitations

- The target is observed unit sales. Stockouts can limit the sales recorded in the data.
- Retailers selected the discounts in the historical data. Discount assignments were observational.
- The historical test was inspected during development. Reported performance is a retrospective evaluation.
- The markdown sweep measures fitted-model response. The study leaves causal sales effects and profit unestimated.

The monotone constraint guarantees a flat or increasing forecast as the supplied markdown rises at fixed inputs. The constrained model recorded **72.92% WAPE**, versus **71.04%** for the paired unconstrained model. [Feature ablation figure](docs/figures/ablations.png) · [Aggregate markdown response figure](docs/figures/response.png)

## Reproduce

Run the commands from the repository root.

| Mode | Command | Requirements |
| --- | --- | --- |
| Aggregate dashboard | `python portfolio_demo.py` | Python standard library |
| Checkpoint replay | `python portfolio_demo.py --evidence /path/to/COMP5064_Evidence` | Modelling dependencies and the local evidence archive |
| Python tests | `python -m pytest` | Repository dependencies and pytest |

Replay verifies required inputs against `replay.sha256` before loading the seed-zero checkpoints. The reproduction guide lists the source checksums, feature rebuild and full training and verification commands. [Reproduction guide](docs/reproduce.md) · [Browser smoke check](tests/browser_smoke.py)

## Repository map

| Path | Contents |
| --- | --- |
| [`datasets/visuelle2/`](datasets/visuelle2/) | Four source CSVs and attribution |
| [`work/final_report/`](work/final_report/) | Modelling, evaluation and replay code |
| [`portfolio/`](portfolio/) | Dashboard HTML, CSS and JavaScript |
| [`portfolio_demo.py`](portfolio_demo.py) | Local dashboard server |
| [`docs/results/`](docs/results/) · [`docs/figures/`](docs/figures/) | Run-level results, study manifests and figures |
| [`docs/materials/`](docs/materials/) | Final report and presentation |
| [`tests/`](tests/) | Python tests and browser smoke check |

## Credits and citation

Project by **Khush Bhavin Maru**. The repository preserves the coursework source.

Dataset by **Humatics Lab and Nuna Lie**. Cite Geri Skenderi, Christian Joppi, Matteo Denitto, Berniero Scarpa and Marco Cristani. *The Multi-Modal Universe of Fast-Fashion: The Visuelle 2.0 Benchmark*. CVPR Workshops, 2022, pp. 2241–2246. [Dataset and access form](https://humaticslab.github.io/forecasting/visuelle) · [Paper](https://openaccess.thecvf.com/content/CVPR2022W/CVFAD/html/Skenderi_The_Multi-Modal_Universe_of_Fast-Fashion_The_Visuelle_2.0_Benchmark_CVPRW_2022_paper.html)
