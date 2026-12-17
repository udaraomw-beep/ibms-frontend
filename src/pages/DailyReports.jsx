import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";
import DailyShipmentChart from "./DailyShipmentChart.jsx";

const numberFormat = new Intl.NumberFormat("en-GB");

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const monthFormat = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function currentSriLankaMonth() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;

  return `${year}-${month}`;
}

function displayDate(value) {
  return dateFormat.format(new Date(`${value}T00:00:00Z`));
}

const reportStyles = `
  .ibms-report-print-heading {
    display: none;
  }

  @media print {
    @page {
      size: A4 landscape;
      margin: 12mm;
    }

    /* Follow the report through the app layout and hide sibling panels. */
    body *:has(#ibms-monthly-report) > :not(:has(#ibms-monthly-report)):not(#ibms-monthly-report),
    body > :not(:has(#ibms-monthly-report)):not(#ibms-monthly-report) {
      display: none !important;
    }

    html,
    body,
    body *:has(#ibms-monthly-report),
    #ibms-monthly-report {
      display: block !important;
      position: static !important;
      width: auto !important;
      min-width: 0 !important;
      max-width: none !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow: visible !important;
      margin: 0 !important;
      padding: 0 !important;
      transform: none !important;
      background: white !important;
    }

    #ibms-monthly-report {
      color: #111;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    #ibms-monthly-report .ibms-report-print-heading {
      display: block;
      margin-bottom: 4mm;
    }

    #ibms-monthly-report .ibms-report-panel {
      margin: 0 0 3mm !important;
      box-shadow: none;
    }

    /* Keep the chart and its title together. */
    #ibms-monthly-report .ibms-report-chart {
      break-inside: avoid;
    }

    /* The chart's caption identifies the active metric on paper. */
    #ibms-monthly-report .ibms-report-chart .MuiToggleButtonGroup-root {
      display: none !important;
    }

    /* Fit a 31-day chart across the printable page. */
    #ibms-monthly-report .ibms-report-chart ol {
      width: 100% !important;
      min-width: 0 !important;
      gap: 2px !important;
    }

    #ibms-monthly-report .ibms-report-chart li {
      flex: 1 1 0 !important;
      min-width: 0 !important;
    }

    #ibms-monthly-report .ibms-report-chart li .MuiTypography-caption {
      font-size: 8pt;
    }

    /* Release the on-screen scroll area so every table row can print. */
    #ibms-monthly-report .ibms-report-table-panel,
    #ibms-monthly-report .MuiTableContainer-root {
      display: block !important;
      height: auto !important;
      max-height: none !important;
      overflow: visible !important;
    }

    #ibms-monthly-report thead {
      display: table-header-group;
    }

    #ibms-monthly-report tr {
      break-inside: avoid;
    }

    #ibms-monthly-report th {
      position: static !important;
    }

    #ibms-monthly-report th,
    #ibms-monthly-report td {
      padding: 3px 8px;
      font-size: 9pt;
    }
  }
`;

export default function Reports() {
  const [month, setMonth] = useState(currentSriLankaMonth);
  const [sentDaysOnly, setSentDaysOnly] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const validMonth = /^20\d{2}-(0[1-9]|1[0-2])$/.test(month);

  useEffect(() => {
    if (!validMonth) {
      setReport(null);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");
      setReport(null);

      try {
        const response = await api.get("/reports/daily-sent", {
          params: { month },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const body = response.data;

        if (
          body?.status !== "success" ||
          body.month !== month ||
          !body.totals ||
          !Array.isArray(body.days)
        ) {
          throw new Error("The server returned an invalid daily report.");
        }

        setReport(body);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not load the daily sent report.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadReport();
    return () => controller.abort();
  }, [month, validMonth, refreshVersion]);

  const currentReport = report?.month === month ? report : null;
  const days = currentReport?.days ?? [];

  const visibleDays = sentDaysOnly
    ? days.filter((day) => day.cartons > 0)
    : days;

  const chartRows = visibleDays.map((day) => ({
    dateLabel: displayDate(day.date),
    dayLabel: day.date.slice(8, 10),
    cartons: day.cartons,
    batches: day.batches,
    pieces: day.pieces,
  }));

  function refresh() {
    setRefreshVersion((previous) => previous + 1);
  }

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <style>{reportStyles}</style>

      <Typography variant="h5" fontWeight={700}>
        Reports
      </Typography>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <TextField
            type="month"
            label="Report month"
            size="small"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            error={!validMonth}
            helperText={!validMonth ? "Select a month from 2000 to 2099." : ""}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { min: "2000-01", max: "2099-12" },
            }}
          />

          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={sentDaysOnly}
                onChange={(event) => setSentDaysOnly(event.target.checked)}
              />
            }
            label="Only days with Send Stock"
          />

          <Box sx={{ flexGrow: 1 }} />

          <Button
            variant="outlined"
            onClick={refresh}
            disabled={loading || !validMonth}
          >
            Refresh
          </Button>

          <Button
            variant="contained"
            onClick={() => window.print()}
            disabled={loading || !currentReport}
          >
            Print report
          </Button>
        </Stack>
      </Paper>

      {loading && <LinearProgress aria-label="Loading daily shipment report" />}

      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={refresh}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {currentReport && (
        <Stack id="ibms-monthly-report" spacing={1.5} sx={{ minWidth: 0 }}>
          <Box className="ibms-report-print-heading">
            <Typography variant="overline">Omegaline | IBMS</Typography>
            <Typography component="h1" variant="h5" fontWeight={700}>
              Stock sent report —{" "}
              {monthFormat.format(new Date(`${month}-01T00:00:00Z`))}
            </Typography>
            <Typography variant="body2">
              {sentDaysOnly ? "Only days with Send Stock" : "All calendar days"}
              {" · "}Sri Lanka time
            </Typography>
          </Box>

          <Paper
            className="ibms-report-panel"
            variant="outlined"
            sx={{ px: 1.5, py: 1 }}
          >
            <Typography variant="body2">
              <strong>Month total</strong>
              {" · "}Cartons:{" "}
              {numberFormat.format(currentReport.totals.cartons)}
              {" · "}Batches:{" "}
              {numberFormat.format(currentReport.totals.batches)}
              {" · "}Pieces: {numberFormat.format(currentReport.totals.pieces)}
            </Typography>
          </Paper>

          <Box
            className="ibms-report-panel ibms-report-chart"
            sx={{ minWidth: 0 }}
          >
            <DailyShipmentChart rows={chartRows} />
          </Box>

          <Paper
            className="ibms-report-panel ibms-report-table-panel"
            variant="outlined"
            sx={{ overflow: "hidden" }}
          >
            <Typography
              variant="subtitle1"
              fontWeight={700}
              sx={{ px: 1.5, py: 1 }}
            >
              Daily stock sent
            </Typography>

            <TableContainer sx={{ maxHeight: "60vh" }}>
              <Table size="small" stickyHeader aria-label="Daily stock sent">
                <TableHead>
                  <TableRow
                    sx={{
                      "& th": {
                        backgroundColor: "#173B59",
                        color: "white",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      },
                    }}
                  >
                    <TableCell>Sent date (Sri Lanka)</TableCell>
                    <TableCell align="right">Cartons</TableCell>
                    <TableCell align="right">Batches</TableCell>
                    <TableCell align="right">Pieces</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {visibleDays.map((day) => (
                    <TableRow key={day.date} hover>
                      <TableCell>{displayDate(day.date)}</TableCell>
                      <TableCell align="right">
                        {numberFormat.format(day.cartons)}
                      </TableCell>
                      <TableCell align="right">
                        {numberFormat.format(day.batches)}
                      </TableCell>
                      <TableCell align="right">
                        {numberFormat.format(day.pieces)}
                      </TableCell>
                    </TableRow>
                  ))}

                  {visibleDays.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                        No Send Stock recorded for this month.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Stack>
      )}
    </Stack>
  );
}
