import { useState } from "react";
import { Box, Checkbox, FormControlLabel, Typography } from "@mui/material";

const number = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 1,
});

const monthNames = [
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

const skuGroups = [
  { key: "1", label: "1 SKU", color: "#1267A5" },
  { key: "2", label: "2 SKUs", color: "#007F73" },
  { key: "3", label: "3 SKUs", color: "#8056AA" },
  { key: "4", label: "4 SKUs", color: "#C76712" },
  { key: "5", label: "5+ SKUs", color: "#B84369" },
  { key: "unknown", label: "Unknown", color: "#657482" },
];

const fillSeries = [
  { key: "AIR", label: "AIR", color: "#1267A5" },
  { key: "SEA", label: "SEA", color: "#D56916" },
];

const chartStyles = `
  .shipment-charts {
    display: grid;
    gap: 14px;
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
    break-inside: avoid;
  }

  .shipment-chart-card figcaption {
    margin-bottom: 4px;
    font-size: 1rem;
    font-weight: 700;
  }

  .shipment-chart-note {
    margin: 0 0 10px;
    color: #435968;
    font-size: 0.84rem;
  }

  .shipment-chart-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 16px;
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

  .shipment-chart-scroll {
    min-width: 0;
    overflow-x: auto;
  }

  .shipment-chart-svg {
    display: block;
    width: 100%;
    height: auto;
    font-family: Arial, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  @media print {
    .shipment-chart-card {
      page-break-inside: avoid;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .shipment-chart-scroll {
      overflow: visible !important;
    }

    .shipment-chart-svg {
      min-width: 0 !important;
      width: 100% !important;
    }
  }
`;

function getPeriods(period, monthly) {
  if (!monthly) {
    return monthNames.map((label, index) => ({
      key: `${period}-${String(index + 1).padStart(2, "0")}`,
      label,
    }));
  }

  const [year, month] = period.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;

    return {
      key: `${period}-${String(day).padStart(2, "0")}`,
      label: String(day),
    };
  });
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function ChartCard({ title, note, children }) {
  return (
    <Box component="figure" className="shipment-chart-card">
      <figcaption>{title}</figcaption>
      <p className="shipment-chart-note">{note}</p>
      {children}
    </Box>
  );
}

function Legend({ series, referenceLabel }) {
  return (
    <div className="shipment-chart-legend">
      {series.map((item) => (
        <span key={item.key}>
          <i aria-hidden="true" style={{ backgroundColor: item.color }} />
          {item.label}
        </span>
      ))}

      {referenceLabel && <span>{referenceLabel}</span>}
    </div>
  );
}

function getCountAxis(highest) {
  const roughStep = Math.max(1, highest / 5);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10]
    .map((factor) => factor * magnitude)
    .find((candidate) => candidate >= roughStep);

  const max = Math.max(step, Math.ceil(highest / step) * step);
  const ticks = [];

  for (let tick = 0; tick <= max; tick += step) {
    ticks.push(tick);
  }

  return { max, ticks };
}

function getFillAxis(highest) {
  const max = Math.ceil(Math.max(100, highest) / 25) * 25;
  const step = Math.max(25, Math.ceil(max / 5 / 25) * 25);
  const ticks = new Set([0, 100, max]);

  for (let tick = step; tick < max; tick += step) {
    ticks.add(tick);
  }

  return { max, ticks: [...ticks].sort((a, b) => a - b) };
}

// Use one scale for every visible series. Center each group on its date.
function GroupedBarChart({
  periods,
  valuesByPeriod,
  series,
  axis,
  monthly,
  percentage = false,
  ariaLabel,
}) {
  const width = 1100;
  const height = 260;
  const left = 60;
  const right = 14;
  const top = percentage ? 16 : 36;
  const baseline = 226;

  const slot = (width - left - right) / periods.length;
  const gap = 2;
  const barWidth = Math.min(
    23,
    (slot * 0.88 - gap * (series.length - 1)) / series.length,
  );

  function y(value) {
    return baseline - (value / axis.max) * (baseline - top);
  }

  function formatValue(value) {
    return `${number.format(value)}${percentage ? "%" : ""}`;
  }

  return (
    <div className="shipment-chart-scroll">
      <svg
        className="shipment-chart-svg"
        style={{ minWidth: monthly ? 760 : 540 }}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
      >
        {axis.ticks.map((tick) => {
          const reference = percentage && tick === 100;

          return (
            <g key={tick}>
              <line
                x1={left}
                x2={width - right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={reference ? "#586B78" : "#DCE5EA"}
                strokeDasharray={reference ? "5 4" : undefined}
              />
              <text
                x={left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                fontSize="12"
                fill="#435968"
              >
                {formatValue(tick)}
              </text>
            </g>
          );
        })}

        {periods.map(({ key, label }, index) => {
          const middle = left + (index + 0.5) * slot;
          const entry = valuesByPeriod.get(key);
          const present = series.filter((item) => entry?.[item.key] != null);
          const groupWidth =
            present.length * barWidth + Math.max(0, present.length - 1) * gap;

          return (
            <g key={key}>
              {present.map((item, seriesIndex) => {
                const value = entry[item.key];
                const x =
                  middle - groupWidth / 2 + seriesIndex * (barWidth + gap);
                const barTop = y(value);

                // Separate labels vertically when adjacent bars are equal.
                const labelOffset = 4 + (present.length - 1 - seriesIndex) * 10;

                return (
                  <g key={item.key}>
                    <title>{`${key} · ${item.label}: ${formatValue(value)}`}</title>

                    <rect
                      x={x}
                      y={value === 0 ? baseline - 1 : barTop}
                      width={barWidth}
                      height={Math.max(1, baseline - barTop)}
                      fill={item.color}
                    />

                    {!percentage && (
                      <text
                        x={x + barWidth / 2}
                        y={barTop - labelOffset}
                        textAnchor="middle"
                        fontSize={monthly ? 10 : 12}
                        fontWeight="600"
                        fill={item.color}
                      >
                        {number.format(value)}
                      </text>
                    )}
                  </g>
                );
              })}

              <text
                x={middle}
                y={baseline + 20}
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
  );
}

function HuComparisonChart({ dispatch, periods, period, monthly }) {
  const [showMissing, setShowMissing] = useState(false);

  const valuesByPeriod = new Map();
  let highest = 0;
  let hasMissingDetails = false;
  let totalsUnavailable = false;

  for (const row of dispatch) {
    // The API repeats the combined counts on each shipping-mode row.
    // Read them once per day/month to avoid double counting.
    if (valuesByPeriod.has(row.period)) continue;

    if (
      !isCount(row.periodTotalHus) ||
      !isCount(row.periodNestedHus) ||
      !isCount(row.periodBoxesMissingHuDetails)
    ) {
      totalsUnavailable = true;
      break;
    }

    valuesByPeriod.set(row.period, {
      totalHus: row.periodTotalHus,
      nestedHus: row.periodNestedHus,
      missingBoxes: row.periodBoxesMissingHuDetails,
    });

    highest = Math.max(
      highest,
      row.periodTotalHus,
      row.periodNestedHus,
      showMissing ? row.periodBoxesMissingHuDetails : 0,
    );

    if (row.periodBoxesMissingHuDetails > 0) {
      hasMissingDetails = true;
    }
  }

  const series = [
    {
      key: "totalHus",
      label: hasMissingDetails ? "Total HUs (known)" : "Total HUs",
      color: "#2863C6",
    },
    {
      key: "nestedHus",
      label: "Nested HUs (boxes sent)",
      color: "#087F76",
    },
  ];

  if (showMissing) {
    series.push({
      key: "missingBoxes",
      label: "Boxes missing HU details",
      color: "#AF590C",
    });
  }

  const interval = monthly ? "day" : "month";

  return (
    <ChartCard
      title={`Total HUs and Nested HUs per ${interval} · ${period}`}
      note={`Each original HU counts once per ${interval} across all shipping modes. A gap means no boxes were sent.`}
    >
      {totalsUnavailable ? (
        <Typography variant="body2">
          Combined HU counts are unavailable. Refresh the report after updating
          the shipment-analysis backend.
        </Typography>
      ) : valuesByPeriod.size === 0 ? (
        <Typography variant="body2">
          No boxes were sent during this period.
        </Typography>
      ) : (
        <>
          {/* The existing PDF helper uses html2canvas. Omit the interactive
              checkbox from its capture while retaining the selected legend. */}
          <Box
            data-html2canvas-ignore="true"
            sx={{ displayPrint: "none", mb: 0.5 }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={showMissing}
                  onChange={(event) => setShowMissing(event.target.checked)}
                />
              }
              label="Show boxes missing HU details"
            />
          </Box>

          <Legend series={series} />

          {hasMissingDetails && (
            <p className="shipment-chart-note">
              The blue bars count recorded original HU numbers.
              {showMissing &&
                " The orange bars show how many of the sent boxes have incomplete HU details."}
            </p>
          )}

          <GroupedBarChart
            periods={periods}
            valuesByPeriod={valuesByPeriod}
            series={series}
            axis={getCountAxis(highest)}
            monthly={monthly}
            ariaLabel={`${series.map((item) => item.label).join(", ")} per ${interval} for ${period}`}
          />
        </>
      )}
    </ChartCard>
  );
}

function FillChart({ dispatch, periods, period, monthly }) {
  const valuesByPeriod = new Map();
  let highest = 100;

  for (const row of dispatch) {
    if (row.mode !== "AIR" && row.mode !== "SEA") continue;
    if (!Number.isFinite(row.averageFill) || row.averageFill < 0) continue;

    const entry = valuesByPeriod.get(row.period) ?? {};
    entry[row.mode] = row.averageFill;
    valuesByPeriod.set(row.period, entry);
    highest = Math.max(highest, row.averageFill);
  }

  return (
    <ChartCard
      title={`AIR vs SEA carton fill · ${period}`}
      note={`Average fill per sent carton, by ${monthly ? "day" : "month"}. A gap means no recorded dispatch for that mode.`}
    >
      {valuesByPeriod.size === 0 ? (
        <Typography variant="body2">
          No AIR or SEA fill data for this period.
        </Typography>
      ) : (
        <>
          <Legend
            series={fillSeries}
            referenceLabel="Dashed line = 100% full"
          />

          <GroupedBarChart
            periods={periods}
            valuesByPeriod={valuesByPeriod}
            series={fillSeries}
            axis={getFillAxis(highest)}
            monthly={monthly}
            percentage
            ariaLabel={`Average AIR and SEA carton fill for ${period}. Exact values are in the Dispatch and fill table.`}
          />
        </>
      )}
    </ChartCard>
  );
}

function SkuChart({ mixing, period }) {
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
  dispatch = [],
  mixing = [],
  period,
  monthly,
}) {
  return (
    <Box className="shipment-charts">
      <style>{chartStyles}</style>

      {tab === 1 && (
        <DispatchCharts dispatch={dispatch} period={period} monthly={monthly} />
      )}

      {tab === 2 && <SkuChart mixing={mixing} period={period} />}
    </Box>
  );
}

function DispatchCharts({ dispatch, period, monthly }) {
  const periods = getPeriods(period, monthly);

  return (
    <>
      <HuComparisonChart
        dispatch={dispatch}
        periods={periods}
        period={period}
        monthly={monthly}
      />

      <FillChart
        dispatch={dispatch}
        periods={periods}
        period={period}
        monthly={monthly}
      />
    </>
  );
}
