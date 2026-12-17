import { Box, Typography } from "@mui/material";

const AIR = "#1267A5";
const SEA = "#D56916";

const skuGroups = [
  { key: "1", label: "1 SKU", color: "#1267A5" },
  { key: "2", label: "2 SKUs", color: "#007F73" },
  { key: "3", label: "3 SKUs", color: "#8056AA" },
  { key: "4", label: "4 SKUs", color: "#C76712" },
  { key: "5", label: "5+ SKUs", color: "#B84369" },
  { key: "unknown", label: "Unknown", color: "#657482" },
];

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const number = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 1,
});

const chartStyles = `
  .shipment-charts {
    margin: 16px 0 20px;
    min-width: 0;
  }

  .shipment-chart-card {
    margin: 0;
    min-width: 0;
    padding: 16px;
    border: 1px solid #d7e1e8;
    border-radius: 8px;
    background: white;
    color: #193449;
  }

  .shipment-chart-card figcaption {
    font-size: 1rem;
    font-weight: 700;
    margin-bottom: 4px;
  }

  .shipment-chart-note {
    margin: 0 0 10px;
    color: #435968;
    font-size: 0.84rem;
  }

  .shipment-chart-scroll {
    overflow-x: auto;
  }

  .shipment-chart-svg {
    display: block;
    width: 100%;
    height: auto;
    font-family: Arial, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  .shipment-chart-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
    margin: 6px 0 8px;
    font-size: 0.83rem;
  }

  .shipment-chart-legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .shipment-chart-legend i {
    display: inline-block;
    width: 13px;
    height: 10px;
    border-radius: 2px;
  }

  @media screen {
    .shipment-chart-print-only {
      display: none;
    }
  }

  @media print {
    .shipment-charts {
      margin: 4mm 0;
    }

    .shipment-chart-card,
    .shipment-chart-print-only {
      display: block !important;
      break-inside: avoid;
      page-break-inside: avoid;
      margin: 0 0 3mm;
      padding: 3mm;
      border-radius: 0;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .shipment-chart-scroll {
      overflow: visible !important;
    }

    .shipment-chart-svg {
      width: 100% !important;
      min-width: 0 !important;
    }
  }
`;

function getPeriods(period, monthly) {
  if (!monthly) {
    return months.map((label, index) => ({
      key: `${period}-${String(index + 1).padStart(2, "0")}`,
      label,
    }));
  }

  const [year, month] = period.split("-").map(Number);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return Array.from({ length: days }, (_, index) => ({
    key: `${period}-${String(index + 1).padStart(2, "0")}`,
    label: String(index + 1),
  }));
}

function ChartCard({ title, note, printOnly, children }) {
  return (
    <Box
      component="figure"
      className={`shipment-chart-card${printOnly ? " shipment-chart-print-only" : ""}`}
    >
      <figcaption>{title}</figcaption>
      <p className="shipment-chart-note">{note}</p>
      {children}
    </Box>
  );
}

function FillChart({ dispatch, period, monthly, printOnly }) {
  const periods = getPeriods(period, monthly);
  const values = new Map();
  let highest = 100;

  for (const row of dispatch) {
    if (row.mode !== "AIR" && row.mode !== "SEA") continue;
    if (row.averageFill == null || !Number.isFinite(row.averageFill)) continue;

    values.set(`${row.period}/${row.mode}`, row.averageFill);
    highest = Math.max(highest, row.averageFill);
  }

  const width = 1000;
  const height = 238;
  const left = 54;
  const right = 12;
  const top = 16;
  const baseline = 200;
  const plotWidth = width - left - right;
  const plotHeight = baseline - top;
  const slot = plotWidth / periods.length;
  const barWidth = Math.min(22, slot * 0.32);
  const maxFill = Math.ceil(highest / 25) * 25;
  const tickStep = Math.max(25, Math.ceil(maxFill / 5 / 25) * 25);
  const ticks = new Set([0, 100, maxFill]);

  for (let value = tickStep; value < maxFill; value += tickStep) {
    ticks.add(value);
  }

  function y(value) {
    return baseline - (value / maxFill) * plotHeight;
  }

  return (
    <ChartCard
      title={`AIR vs SEA carton fill · ${period}`}
      note={`Average fill per sent carton, by ${monthly ? "day" : "month"}. A gap means no recorded dispatch for that mode.`}
      printOnly={printOnly}
    >
      {values.size === 0 ? (
        <Typography variant="body2">
          No AIR or SEA fill data for this period.
        </Typography>
      ) : (
        <>
          <div className="shipment-chart-legend">
            <span>
              <i style={{ background: AIR }} />
              AIR
            </span>
            <span>
              <i style={{ background: SEA }} />
              SEA
            </span>
            <span>Dashed line = 100% full</span>
          </div>

          <div className="shipment-chart-scroll">
            <svg
              className="shipment-chart-svg"
              style={{ minWidth: monthly ? 760 : 540 }}
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Average AIR and SEA carton fill for ${period}. Exact values are available in the Dispatch and fill table.`}
            >
              {Array.from(ticks)
                .sort((a, b) => a - b)
                .map((tick) => (
                  <g key={tick}>
                    <line
                      x1={left}
                      x2={width - right}
                      y1={y(tick)}
                      y2={y(tick)}
                      stroke={tick === 100 ? "#586B78" : "#DCE5EA"}
                      strokeDasharray={tick === 100 ? "5 4" : undefined}
                    />
                    <text
                      x={left - 8}
                      y={y(tick) + 4}
                      textAnchor="end"
                      fontSize="12"
                      fill="#435968"
                    >
                      {tick}%
                    </text>
                  </g>
                ))}

              {periods.map(({ key, label }, index) => {
                const middle = left + (index + 0.5) * slot;

                return (
                  <g key={key}>
                    {["AIR", "SEA"].map((mode) => {
                      const value = values.get(`${key}/${mode}`);
                      if (value === undefined) return null;

                      const x =
                        mode === "AIR" ? middle - barWidth - 1 : middle + 1;

                      return (
                        <rect
                          key={mode}
                          x={x}
                          y={value === 0 ? baseline - 1 : y(value)}
                          width={barWidth}
                          height={Math.max(1, baseline - y(value))}
                          fill={mode === "AIR" ? AIR : SEA}
                        >
                          <title>{`${key} · ${mode} · ${number.format(value)}% fill`}</title>
                        </rect>
                      );
                    })}

                    <text
                      x={middle}
                      y={baseline + 19}
                      textAnchor="middle"
                      fontSize="12"
                      fill="#304858"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </>
      )}
    </ChartCard>
  );
}

function SkuChart({ mixing, period, printOnly }) {
  const counts = new Map();
  let total = 0;

  for (const row of mixing) {
    const key = row.skuGroup == null ? "unknown" : String(row.skuGroup);
    counts.set(key, (counts.get(key) ?? 0) + row.cartons);
    total += row.cartons;
  }

  const groups = skuGroups.filter(
    (group) => group.key !== "unknown" || counts.has("unknown"),
  );

  const width = 820;
  const left = 92;
  const barArea = 490;
  const rowHeight = 31;

  return (
    <ChartCard
      title={`SKU mixing · ${period}`}
      note="Share of all sent cartons across shipping modes. Each carton counts once, even when it carries several HU stickers."
      printOnly={printOnly}
    >
      {total === 0 ? (
        <Typography variant="body2">
          No sent cartons for this period.
        </Typography>
      ) : (
        <div className="shipment-chart-scroll">
          <svg
            className="shipment-chart-svg"
            style={{ minWidth: 460, maxWidth: 880 }}
            viewBox={`0 0 ${width} ${groups.length * rowHeight + 8}`}
            role="img"
            aria-label={`Distinct SKUs per carton across ${number.format(total)} sent cartons for ${period}`}
          >
            {groups.map((group, index) => {
              const count = counts.get(group.key) ?? 0;
              const share = (100 * count) / total;
              const top = index * rowHeight + 5;

              return (
                <g key={group.key}>
                  <text x="0" y={top + 14} fontSize="14" fill="#304858">
                    {group.label}
                  </text>

                  <rect
                    x={left}
                    y={top}
                    width={barArea}
                    height="18"
                    rx="3"
                    fill="#EDF2F5"
                  />
                  <rect
                    x={left}
                    y={top}
                    width={(share / 100) * barArea}
                    height="18"
                    rx="3"
                    fill={group.color}
                  />

                  <text
                    x={left + barArea + 14}
                    y={top + 14}
                    fontSize="14"
                    fill="#193449"
                  >
                    {number.format(count)} {count === 1 ? "carton" : "cartons"}
                    {" · "}
                    {number.format(share)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </ChartCard>
  );
}

export default function ShipmentCharts({
  tab,
  dispatch,
  mixing,
  period,
  monthly,
}) {
  return (
    <Box className="shipment-charts">
      <style>{chartStyles}</style>

      {tab === 1 && (
        <FillChart
          dispatch={dispatch}
          period={period}
          monthly={monthly}
          printOnly={false}
        />
      )}

      {tab === 2 && (
        <SkuChart mixing={mixing} period={period} printOnly={false} />
      )}
    </Box>
  );
}
