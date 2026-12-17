import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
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
import DailyReports from "./DailyReports.jsx";
import ShipmentCharts from "./ShipmentCharts.jsx";

const reportNames = ["Daily HU-Out", "Dispatch & fill", "SKU mixing"];

const numberFormat = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 1,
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

const printStyles = `
  @media print {
    @page {
      size: A4 landscape;
      margin: 12mm;
    }

    body *:has(#shipment-report) > :not(:has(#shipment-report)):not(#shipment-report) {
      display: none !important;
    }

    html, body, body *:has(#shipment-report), #shipment-report {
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
      box-shadow: none !important;
    }

    #shipment-report .MuiTableContainer-root {
      overflow: visible !important;
    }

    #shipment-report thead {
      display: table-header-group;
    }

    #shipment-report tr {
      break-inside: avoid;
    }

    #shipment-report {
      border: 0;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
  }
`;

function PercentCell({ value, scale = 100 }) {
  return (
    <TableCell align="right">
      <Stack alignItems="flex-end" spacing={0.4}>
        <span>{numberFormat.format(value)}%</span>
        <Box
          aria-hidden="true"
          sx={{
            width: 72,
            height: 4,
            bgcolor: "action.hover",
            borderRadius: 1,
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              width: `${(value / scale) * 100}%`,
              height: "100%",
              bgcolor: "primary.main",
            }}
          />
        </Box>
      </Stack>
    </TableCell>
  );
}

function DispatchTable({ rows, monthly }) {
  const scale = rows.reduce(
    (largest, row) => Math.max(largest, row.averageFill),
    100,
  );

  return (
    <Table size="small" aria-label="Dispatch and carton fill">
      <TableHead>
        <TableRow>
          <TableCell>{monthly ? "Dispatch day" : "Dispatch month"}</TableCell>
          <TableCell>Shipping mode</TableCell>
          <TableCell align="right">Sent cartons</TableCell>
          <TableCell align="right">Pieces</TableCell>
          <TableCell align="right">Average fill</TableCell>
        </TableRow>
      </TableHead>

      <TableBody>
        {rows.map((row) => (
          <TableRow key={`${row.period}/${row.mode}`} hover>
            <TableCell>{row.period}</TableCell>
            <TableCell>{row.mode}</TableCell>
            <TableCell align="right">
              {numberFormat.format(row.cartons)}
            </TableCell>
            <TableCell align="right">
              {numberFormat.format(row.pieces)}
            </TableCell>
            <PercentCell value={row.averageFill} scale={scale} />
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MixingTable({ rows }) {
  const totalsByMode = new Map();

  for (const row of rows) {
    const previous = totalsByMode.get(row.mode) ?? 0;
    totalsByMode.set(row.mode, previous + row.cartons);
  }

  return (
    <Table size="small" aria-label="Distinct SKUs per sent carton">
      <TableHead>
        <TableRow>
          <TableCell>Shipping mode</TableCell>
          <TableCell>Distinct SKUs per carton</TableCell>
          <TableCell align="right">Sent cartons</TableCell>
          <TableCell align="right">Share within mode</TableCell>
        </TableRow>
      </TableHead>

      <TableBody>
        {rows.map((row) => {
          const label = row.skuGroup === 5 ? "5+" : (row.skuGroup ?? "Unknown");
          const share = (100 * row.cartons) / totalsByMode.get(row.mode);

          return (
            <TableRow key={`${row.mode}/${label}`} hover>
              <TableCell>{row.mode}</TableCell>
              <TableCell>{label}</TableCell>
              <TableCell align="right">
                {numberFormat.format(row.cartons)}
              </TableCell>
              <PercentCell value={share} />
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function ShipmentAnalysis({ tab }) {
  const [month, setMonth] = useState(currentSriLankaMonth);
  const [year, setYear] = useState(() => month.slice(0, 4));
  const [range, setRange] = useState("month");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [result, setResult] = useState(null);

  const monthly = range === "month";
  const period = monthly ? month : year;

  const valid = monthly
    ? /^20\d{2}-(0[1-9]|1[0-2])$/.test(period)
    : /^20\d{2}$/.test(period);

  useEffect(() => {
    if (!valid) return;

    const controller = new AbortController();

    async function load() {
      try {
        const { data } = await api.get("/reports/shipment-analysis", {
          params: { period },
          signal: controller.signal,
        });

        if (
          data?.status !== "success" ||
          data.period !== period ||
          !Array.isArray(data.dispatch) ||
          !Array.isArray(data.mixing)
        ) {
          throw new Error("The server returned an invalid report.");
        }

        if (!controller.signal.aborted) {
          setResult({ period, refreshVersion, data });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult({
            period,
            refreshVersion,
            error:
              err.response?.data?.message ||
              err.message ||
              "Could not load report.",
          });
        }
      }
    }

    load();
    return () => controller.abort();
  }, [period, valid, refreshVersion]);

  const current =
    valid &&
    result?.period === period &&
    result.refreshVersion === refreshVersion
      ? result
      : null;

  const dispatch = current?.data?.dispatch ?? [];
  const mixing = current?.data?.mixing ?? [];
  const cartons = dispatch.reduce((total, row) => total + row.cartons, 0);
  const pieces = dispatch.reduce((total, row) => total + row.pieces, 0);

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <style>{printStyles}</style>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            md: "120px 190px max-content max-content",
          },
          alignItems: "center",
          gap: "12px",
          pt: "4px",
          "& > .MuiFormControl-root": {
            width: "100%",
            minWidth: 0,
          },
          "& .MuiInputBase-root, & > .MuiButton-root": {
            height: 40,
          },
          "& > .MuiButton-root": {
            whiteSpace: "nowrap",
            px: 2,
          },
        }}
      >
        <TextField
          select
          size="small"
          label="View"
          value={range}
          onChange={(event) => setRange(event.target.value)}
          slotProps={{ select: { native: true } }}
        >
          <option value="month">Monthly</option>
          <option value="year">Annual</option>
        </TextField>

        {monthly ? (
          <TextField
            size="small"
            type="month"
            label="Month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        ) : (
          <TextField
            size="small"
            label="Year"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 4, inputMode: "numeric" } }}
          />
        )}

        <Button
          variant="outlined"
          disabled={!valid || !current}
          onClick={() => setRefreshVersion((previous) => previous + 1)}
        >
          Refresh
        </Button>

        <Button
          variant="contained"
          disabled={cartons === 0}
          onClick={() => window.print()}
        >
          Print report
        </Button>
      </Box>

      <Paper id="shipment-report" variant="outlined" sx={{ p: 2, minWidth: 0 }}>
        <Typography variant="h5" fontWeight={700}>
          {reportNames[tab]} · {period}
        </Typography>

        {!valid ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Choose a valid month or year between 2000 and 2099.
          </Alert>
        ) : !current ? (
          <LinearProgress sx={{ mt: 2 }} />
        ) : current.error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {current.error}
          </Alert>
        ) : cartons === 0 ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            No cartons were sent during this period.
          </Alert>
        ) : (
          <>
            <Typography sx={{ my: 1.5 }}>
              {numberFormat.format(cartons)} sent cartons ·{" "}
              {numberFormat.format(pieces)} pieces
            </Typography>

            <ShipmentCharts
              tab={tab}
              dispatch={dispatch}
              mixing={mixing}
              period={period}
              monthly={monthly}
            />

            <TableContainer
              sx={{
                "& th": {
                  bgcolor: "#173B59",
                  color: "white",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                },
              }}
            >
              {tab === 1 ? (
                <DispatchTable rows={dispatch} monthly={monthly} />
              ) : (
                <MixingTable rows={mixing} />
              )}
            </TableContainer>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              {tab === 1
                ? "Dates use Sri Lanka time. Average fill counts each sent carton once. Shipping mode comes from the carton’s stock record."
                : "Each sent carton belongs to one SKU group. Unknown means its saved SKU details are missing or incomplete."}
            </Typography>
          </>
        )}
      </Paper>
    </Stack>
  );
}

export default function Reports() {
  const [tab, setTab] = useState(0);

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Tabs
        value={tab}
        onChange={(_, value) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Shipment reports"
        sx={{ borderBottom: 1, borderColor: "divider", displayPrint: "none" }}
      >
        {reportNames.map((name) => (
          <Tab key={name} label={name} />
        ))}
      </Tabs>

      {tab === 0 ? <DailyReports /> : <ShipmentAnalysis tab={tab} />}
    </Stack>
  );
}
