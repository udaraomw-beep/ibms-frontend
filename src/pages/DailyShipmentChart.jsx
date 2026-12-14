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
  cartons: { label: "Cartons", color: "#193b56" },
  batches: { label: "Batches", color: "#2863c6" },
  pieces: { label: "Pieces", color: "#087f76" },
};

const numberFormat = new Intl.NumberFormat("en-LK");

export default function DailyShipmentChart({ rows = [] }) {
  const [metric, setMetric] = useState("cartons");
  const { label, color } = metrics[metric];

  const values = rows.map((row) => Number(row[metric]));
  const valid = values.every((value) => Number.isFinite(value) && value >= 0);
  const maximum = Math.max(0, ...values);

  return (
    <Paper
      component="section"
      aria-label="Daily Send Stock chart"
      variant="outlined"
      sx={{ p: 2, minWidth: 0 }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "flex-start", sm: "center" }}
        justifyContent="space-between"
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <Typography component="h2" variant="subtitle1" fontWeight={700}>
          Daily Send Stock chart
        </Typography>

        <ToggleButtonGroup
          exclusive
          size="small"
          value={metric}
          aria-label="Chart metric"
          onChange={(_, next) => {
            if (next) setMetric(next);
          }}
        >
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

      {!valid ? (
        <Typography color="error">
          Check the {label.toLowerCase()} field passed to the chart.
        </Typography>
      ) : maximum === 0 ? (
        <Typography color="text.secondary" sx={{ py: 2 }}>
          No {label.toLowerCase()} sent for the displayed dates.
        </Typography>
      ) : (
        <>
          <Typography variant="caption" color="text.secondary">
            {label} sent per day · Sri Lanka
          </Typography>

          <Box sx={{ overflowX: "auto", mt: 1 }}>
            <Box
              component="ol"
              aria-label={`${label} sent per day`}
              sx={{
                display: "flex",
                alignItems: "flex-end",
                gap: "4px",
                listStyle: "none",
                m: 0,
                p: 0,
                minWidth: rows.length * 36,
              }}
            >
              {rows.map((row, index) => {
                const value = values[index];
                const description = `${row.dateLabel} · ${numberFormat.format(value)} ${label.toLowerCase()}`;

                return (
                  <Box
                    component="li"
                    key={row.dateLabel}
                    aria-label={description}
                    title={description}
                    sx={{
                      flex: "1 0 32px",
                      maxWidth: rows.length <= 7 ? 100 : undefined,
                      textAlign: "center",
                    }}
                  >
                    <Box
                      sx={{
                        height: 125,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                      }}
                    >
                      {value > 0 && (
                        <Typography variant="caption" fontWeight={700}>
                          {numberFormat.format(value)}
                        </Typography>
                      )}

                      <Box
                        aria-hidden="true"
                        sx={{
                          height: value
                            ? Math.max(2, (value / maximum) * 96)
                            : 0,
                          width: "62%",
                          maxWidth: 36,
                          bgcolor: color,
                          borderRadius: "3px 3px 0 0",
                        }}
                      />
                    </Box>

                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ display: "block", pt: 0.5 }}
                    >
                      {row.dayLabel}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </>
      )}
    </Paper>
  );
}
