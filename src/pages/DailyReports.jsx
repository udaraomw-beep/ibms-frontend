import { useEffect, useRef, useState } from "react";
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
import openReportPreview from "../utils/openReportPreview.js";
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

function formatCount(value) {
  return Number.isSafeInteger(value) && value >= 0
    ? numberFormat.format(value)
    : "—";
}

const reportStyles = `
  #ibms-monthly-report .daily-preview-heading {
    display: none;
  }

  #ibms-monthly-report[data-preview] {
    width: 277mm !important;
    min-width: 277mm !important;
    max-width: 277mm !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    box-sizing: border-box;
    background: white;
  }

  #ibms-monthly-report[data-preview] .daily-preview-heading {
    display: block;
  }

  #ibms-monthly-report[data-preview] .daily-table-panel,
  #ibms-monthly-report[data-preview] .MuiTableContainer-root {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }

  #ibms-monthly-report[data-preview] th {
    position: static !important;
  }

  #ibms-monthly-report[data-preview] .MuiToggleButtonGroup-root {
    display: none !important;
  }

  #ibms-monthly-report[data-preview] ol {
    width: 100% !important;
    min-width: 0 !important;
    gap: 2px !important;
  }

  #ibms-monthly-report[data-preview] li {
    flex: 1 1 0 !important;
    min-width: 0 !important;
  }
`;

function MonthSummary({ totals }) {
  return (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1 }}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
        Month total
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          columnGap: 3,
          rowGap: 0.5,
        }}
      >
        <Typography component="span" variant="body2">
          {totals.boxesMissingHuDetails > 0 ? "Total HUs (known)" : "Total HUs"}
          : <strong>{formatCount(totals.totalHus)}</strong>
        </Typography>

        <Typography component="span" variant="body2">
          Nested HUs (boxes sent):{" "}
          <strong>{formatCount(totals.nestedHus ?? totals.cartons)}</strong>
        </Typography>

        <Typography component="span" variant="body2">
          Boxes missing HU details:{" "}
          <strong>{formatCount(totals.boxesMissingHuDetails)}</strong>
        </Typography>

        <Typography component="span" variant="body2">
          Batches: <strong>{formatCount(totals.batches)}</strong>
        </Typography>

        <Typography component="span" variant="body2">
          Pieces: <strong>{formatCount(totals.pieces)}</strong>
        </Typography>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Each recorded original HU counts once per day and once in the month
        total, even when its pieces were sent on several days.
      </Typography>
    </Paper>
  );
}

export default function DailyReports() {
  const [month, setMonth] = useState(currentSriLankaMonth);
  const [sentDaysOnly, setSentDaysOnly] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");

  const reportRef = useRef(null);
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
      setReport(null);
      setError("");

      try {
        const { data } = await api.get("/reports/daily-sent", {
          params: { month },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (
          data?.status !== "success" ||
          data.month !== month ||
          !data.totals ||
          !Array.isArray(data.days)
        ) {
          throw new Error("The server returned an invalid daily report.");
        }

        setReport(data);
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

  // The chart and table share the same filtered daily records.
  // Keep all API counts, including totalHus, nestedHus and missing details.
  const chartRows = visibleDays.map((day) => ({
    ...day,
    dateLabel: displayDate(day.date),
    dayLabel: day.date.slice(8, 10),
  }));

  const title = validMonth
    ? `Stock sent report — ${monthFormat.format(new Date(`${month}-01T00:00:00Z`))}`
    : "Stock sent report";

  const hasMissingDetails = visibleDays.some(
    (day) => day.boxesMissingHuDetails > 0,
  );

  function refresh() {
    setPreviewError("");
    setLoading(true);
    setRefreshVersion((previous) => previous + 1);
  }

  function handlePreview() {
    const sheet = reportRef.current;
    if (!sheet || !currentReport || loading) return;

    setPreviewError("");

    const tableContainer = sheet.querySelector(".MuiTableContainer-root");
    const previousScrollTop = tableContainer?.scrollTop ?? 0;

    try {
      sheet.setAttribute("data-preview", "");
      openReportPreview(sheet, title);
    } catch (err) {
      setPreviewError(err.message || "Could not open the report preview.");
    } finally {
      sheet.removeAttribute("data-preview");

      if (tableContainer) {
        tableContainer.scrollTop = previousScrollTop;
      }
    }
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
            onChange={(event) => {
              setPreviewError("");
              setMonth(event.target.value);
            }}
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
            onClick={handlePreview}
            disabled={loading || !currentReport}
          >
            Preview report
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

      {previewError && (
        <Alert severity="warning" onClose={() => setPreviewError("")}>
          {previewError}
        </Alert>
      )}

      {currentReport && (
        <Stack
          ref={reportRef}
          id="ibms-monthly-report"
          spacing={1.5}
          sx={{ minWidth: 0 }}
        >
          <Box className="daily-preview-heading">
            <Typography variant="overline">Omegaline | IBMS</Typography>
            <Typography component="h1" variant="h5" fontWeight={700}>
              {title}
            </Typography>
            <Typography variant="body2">
              {sentDaysOnly ? "Only days with Send Stock" : "All calendar days"}
              {" · "}Sri Lanka time
            </Typography>
          </Box>

          <MonthSummary totals={currentReport.totals} />

          <Box sx={{ minWidth: 0 }}>
            <DailyShipmentChart rows={chartRows} />
          </Box>

          <Paper
            className="daily-table-panel"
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
                        bgcolor: "#173B59",
                        color: "white",
                        fontWeight: 700,
                        lineHeight: 1.3,
                      },
                    }}
                  >
                    <TableCell>Sent date (Sri Lanka)</TableCell>
                    <TableCell align="right">
                      {hasMissingDetails ? "Total HUs (known)" : "Total HUs"}
                    </TableCell>
                    <TableCell align="right">Nested HUs (boxes sent)</TableCell>
                    <TableCell align="right">
                      Boxes missing HU details
                    </TableCell>
                    <TableCell align="right">Batches</TableCell>
                    <TableCell align="right">Pieces</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {visibleDays.map((day) => (
                    <TableRow key={day.date} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {displayDate(day.date)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCount(day.totalHus)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCount(day.nestedHus ?? day.cartons)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCount(day.boxesMissingHuDetails)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCount(day.batches)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCount(day.pieces)}
                      </TableCell>
                    </TableRow>
                  ))}

                  {visibleDays.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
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
