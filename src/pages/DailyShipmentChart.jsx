import { useState } from "react";
import {
  Box,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

const metrics = {
  totalHus: {
    label: "Total HUs",
    color: "#2863c6",
  },
  nestedHus: {
    label: "Nested HUs (boxes sent)",
    color: "#087f76",
  },
  boxesMissingHuDetails: {
    label: "Boxes missing HU details",
    color: "#af590c",
  },
  batches: {
    label: "Batches",
    color: "#7352a0",
  },
  pieces: {
    label: "Pieces",
    color: "#193b56",
  },
};

const numberFormat = new Intl.NumberFormat("en-GB");
const comparisonKeys = ["totalHus", "nestedHus"];

function getCount(row, key) {
  const raw = key === "nestedHus" ? (row.nestedHus ?? row.cartons) : row[key];

  if (raw == null || String(raw).trim() === "") return null;

  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function displayCount(value) {
  return value === null ? "—" : numberFormat.format(value);
}

export default function DailyShipmentChart({ rows = [] }) {
  const [metric, setMetric] = useState("compareHus");

  const comparing = metric === "compareHus";
  const seriesKeys = comparing ? comparisonKeys : [metric];

  const hasIncompleteBoxes = rows.some(
    (row) => getCount(row, "boxesMissingHuDetails") > 0,
  );

  const series = seriesKeys.map((key) => ({
    key,
    color: metrics[key].color,
    label:
      key === "totalHus" && hasIncompleteBoxes
        ? "Total HUs (known)"
        : metrics[key].label,
  }));

  const days = rows.map((row) => ({
    dateLabel: row.dateLabel,
    dayLabel: row.dayLabel,
    values: series.map(({ key }) => getCount(row, key)),
  }));

  // Use one maximum for both HU series so equal counts have equal heights.
  const maximum = days.reduce(
    (largest, day) =>
      Math.max(largest, ...day.values.map((value) => value ?? 0)),
    0,
  );

  const hasUnavailable = days.some((day) => day.values.includes(null));

  return (
    <Paper
      component="section"
      aria-label="Daily Send Stock chart"
      variant="outlined"
      sx={{ p: 2, minWidth: 0 }}
    >
      <Stack spacing={1} sx={{ mb: 1.5 }}>
        <Typography component="h2" variant="subtitle1" fontWeight={700}>
          Daily Send Stock chart
        </Typography>

        <ToggleButtonGroup
          exclusive
          size="small"
          value={metric}
          aria-label="Chart metric"
          onChange={(_, next) => {
            if (next !== null) setMetric(next);
          }}
          sx={{ alignSelf: "flex-start", flexWrap: "wrap" }}
        >
          <ToggleButton
            value="compareHus"
            sx={{ px: 1.5, textTransform: "none" }}
          >
            Compare HUs
          </ToggleButton>

          {Object.entries(metrics).map(([key, item]) => (
            <ToggleButton
              key={key}
              value={key}
              sx={{ px: 1.5, textTransform: "none" }}
            >
              {item.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>

      <Typography variant="body2" fontWeight={600}>
        {comparing
          ? "Original HUs and boxes sent per day"
          : `${series[0].label} per day`}
        {" · "}Sri Lanka
      </Typography>

      {comparing && (
        <Stack
          direction="row"
          useFlexGap
          flexWrap="wrap"
          spacing={2}
          sx={{ mt: 0.75 }}
        >
          {series.map(({ key, label, color }) => (
            <Stack key={key} direction="row" alignItems="center" spacing={0.75}>
              <Box
                aria-hidden="true"
                sx={{
                  width: 12,
                  height: 12,
                  bgcolor: color,
                  borderRadius: "2px",
                  flexShrink: 0,
                }}
              />
              <Typography variant="caption">{label}</Typography>
            </Stack>
          ))}
        </Stack>
      )}

      {hasUnavailable && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 0.5 }}
        >
          A dash means the count is unavailable for that day.
        </Typography>
      )}

      {days.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          No days match the selected filter.
        </Typography>
      ) : (
        <Box sx={{ overflowX: "auto", mt: 1 }}>
          <Box
            component="ol"
            aria-label={
              comparing
                ? "Daily comparison of original HUs and boxes sent"
                : `${series[0].label} per day`
            }
            sx={{
              display: "flex",
              alignItems: "flex-end",
              gap: "4px",
              listStyle: "none",
              m: 0,
              p: 0,
              minWidth: days.length * (comparing ? 54 : 36),
            }}
          >
            {days.map((day) => {
              const description = series
                .map(({ label }, index) => {
                  const value = day.values[index];
                  return `${label}: ${
                    value === null ? "unavailable" : displayCount(value)
                  }`;
                })
                .join(" · ");

              return (
                <Box
                  component="li"
                  key={day.dateLabel}
                  title={`${day.dateLabel} · ${description}`}
                  aria-label={`${day.dateLabel} · ${description}`}
                  sx={{
                    flex: comparing ? "1 0 50px" : "1 0 32px",
                    maxWidth: days.length <= 7 ? 110 : undefined,
                    minWidth: 0,
                    textAlign: "center",
                  }}
                >
                  <Box
                    sx={{
                      height: 142,
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "center",
                      gap: comparing ? "2px" : 0,
                      borderBottom: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    {series.map(({ key, color }, index) => {
                      const value = day.values[index];
                      const barHeight = value > 0 ? (value / maximum) * 104 : 0;

                      return (
                        <Box
                          key={key}
                          sx={{
                            flex: "1 1 0",
                            minWidth: 0,
                            maxWidth: comparing ? 32 : 48,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                          }}
                        >
                          <Typography
                            component="span"
                            sx={{
                              // Stagger paired labels so three-digit counts
                              // remain readable on a 31-day printed chart.
                              mb: comparing && index === 0 ? "12px" : "1px",
                              fontSize: comparing ? "10px" : "12px",
                              lineHeight: 1.1,
                              fontWeight: value > 0 ? 700 : 400,
                              whiteSpace: "nowrap",
                              color: value === null ? "text.secondary" : color,
                            }}
                          >
                            {displayCount(value)}
                          </Typography>

                          <Box
                            aria-hidden="true"
                            sx={{
                              width: comparing ? "85%" : "70%",
                              height: barHeight,
                              bgcolor: color,
                              borderRadius: "2px 2px 0 0",
                            }}
                          />
                        </Box>
                      );
                    })}
                  </Box>

                  <Typography
                    component="span"
                    variant="caption"
                    sx={{ display: "block", pt: 0.5 }}
                  >
                    {day.dayLabel}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Paper>
  );
}
