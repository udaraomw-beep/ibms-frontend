import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

const numberFormat = new Intl.NumberFormat("en-GB");

const sriLankaDateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getSriLankaDay() {
  const parts = sriLankaDateFormat.formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function readCount(value) {
  if (value == null || value === "") {
    throw new Error("Missing dashboard count.");
  }

  const count = Number(value);

  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error("Invalid dashboard count.");
  }

  return count;
}

async function getReportData(path, signal, params) {
  const response = await api.get(path, { signal, params });

  if (response.data?.status !== "success") {
    throw new Error(response.data?.message || "Could not load dashboard data.");
  }

  return response.data;
}

async function getShippingCount(shipping, signal) {
  const body = await getReportData("/stock", signal, {
    status: "ACTIVE",
    shipping,
    page: 1,
    limit: 1,
  });

  return readCount(body.pagination?.total);
}

async function getListCount(path, signal) {
  const body = await getReportData(path, signal);

  if (!Array.isArray(body.data)) {
    throw new Error("Invalid carton list.");
  }

  return body.data.length;
}

async function getNoStoCount(signal) {
  const body = await getReportData("/stock/no-sto-summary", signal);

  if (body.data?.source_available === false) {
    return "Import STO file";
  }

  return readCount(body.data?.no_sto_hus);
}

const dailyTasks = [
  {
    label: "Import latest files",
    path: "/data-update",
    color: "#245FCD",
  },
  {
    label: "Scan incoming HUs",
    path: "/hu-in",
    color: "#087C72",
  },
  {
    label: "Open Mergeable print list",
    path: "/mergeable",
    color: "#7442BC",
  },
  {
    label: "Scan cartons for HU-Out",
    path: "/hu-out",
    color: "#9C570A",
  },
];

function SummaryCard({ title, value, color, path, description }) {
  const content = (
    <>
      <Typography
        component="h2"
        variant="body2"
        color="text.secondary"
        fontWeight={600}
      >
        {title}
      </Typography>

      <Typography
        component="p"
        sx={{
          my: 0.5,
          fontSize: typeof value === "number" ? "2rem" : "1.25rem",
          fontWeight: 700,
          lineHeight: 1.25,
          color,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {typeof value === "number" ? numberFormat.format(value) : value}
      </Typography>

      <Typography variant="caption" color="text.secondary">
        {description}
      </Typography>
    </>
  );

  return (
    <Card
      variant="outlined"
      sx={{
        minWidth: 0,
        borderLeft: `5px solid ${color}`,
        borderRadius: 2,
      }}
    >
      {path ? (
        <CardActionArea
          component={RouterLink}
          to={path}
          sx={{
            height: "100%",
            display: "block",
            p: 2,
            textAlign: "left",
          }}
        >
          {content}
        </CardActionArea>
      ) : (
        <Box sx={{ p: 2 }}>{content}</Box>
      )}
    </Card>
  );
}

function ShippingRow({ label, count, largest, color, loading }) {
  const available = Number.isFinite(count);
  const width = available && largest > 0 ? (count / largest) * 100 : 0;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "52px minmax(0, 1fr) minmax(48px, auto)",
        alignItems: "center",
        columnGap: 1.5,
      }}
    >
      <Typography variant="body2" fontWeight={600}>
        {label}
      </Typography>

      <Box
        aria-hidden="true"
        sx={{
          height: 14,
          borderRadius: 1,
          bgcolor: "#EDF2F6",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            width: `${width}%`,
            height: "100%",
            bgcolor: color,
          }}
        />
      </Box>

      <Typography
        variant="body2"
        fontWeight={700}
        sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}
      >
        {loading ? "…" : available ? numberFormat.format(count) : "Unavailable"}
      </Typography>
    </Box>
  );
}

export default function Dashboard() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const day = getSriLankaDay();

    async function loadDashboard() {
      setLoading(true);

      const requests = {
        active: getReportData("/stock/summary", signal).then((body) =>
          readCount(body.data?.active_hus),
        ),

        mergeable: getListCount("/mergeable", signal),

        noSto: getNoStoCount(signal),

        waiting: getListCount("/hu-out/queue", signal),

        sent: getReportData("/hu-out/daily-report", signal, {
          date: day,
        }).then((body) => readCount(body.summary?.cartons)),

        sea: getShippingCount("SEA", signal),
        air: getShippingCount("AIR", signal),
      };

      const keys = Object.keys(requests);
      const results = await Promise.allSettled(Object.values(requests));

      if (signal.aborted) return;

      const next = {};

      results.forEach((result, index) => {
        next[keys[index]] = result.status === "fulfilled" ? result.value : null;
      });

      setCounts(next);
      setLoading(false);
    }

    loadDashboard();
    return () => controller.abort();
  }, [refreshVersion]);

  function displayCount(key) {
    if (loading) return "…";
    return counts[key] ?? "Unavailable";
  }

  const largestShippingCount = Math.max(counts.sea ?? 0, counts.air ?? 0);

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Typography component="h1" variant="h4" fontWeight={700}>
          Dashboard
        </Typography>

        <Button
          variant="outlined"
          disabled={loading}
          onClick={() => setRefreshVersion((previous) => previous + 1)}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </Box>

      <Box
        aria-label="Stock and dispatch summary"
        aria-busy={loading}
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(5, minmax(0, 1fr))",
          },
          gap: 1.5,
        }}
      >
        <SummaryCard
          title="Active HUs"
          value={displayCount("active")}
          color="#245FCD"
          path="/hu-mixing"
          description="Active HUs in the stock sheet"
        />

        <SummaryCard
          title="Mergeable"
          value={displayCount("mergeable")}
          color="#087C72"
          path="/mergeable"
          description="Cartons on the daily check list"
        />

        <SummaryCard
          title="NO-STO"
          value={displayCount("noSto")}
          color="#9C570A"
          path="/hu-mixing?noSto=1"
          description="In-stock cartons with no matching STO record"
        />

        <SummaryCard
          title="Waiting for HU-Out"
          value={displayCount("waiting")}
          color="#7442BC"
          path="/hu-out"
          description="Scanned and queued for stock"
        />

        <SummaryCard
          title="Cartons sent today"
          value={displayCount("sent")}
          color="#227441"
          path="/stock-history"
          description="Sent to stock today in Sri Lanka"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0, 1.6fr) minmax(260px, 1fr)",
          },
          gap: 2,
          alignItems: "stretch",
        }}
      >
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
          <Typography component="h2" variant="h6" fontWeight={700}>
            Stock by shipping mode
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Active HUs assigned to SEA or AIR
          </Typography>

          <Stack spacing={2.5} sx={{ mt: 3 }}>
            <ShippingRow
              label="SEA"
              count={counts.sea}
              largest={largestShippingCount}
              color="#245FCD"
              loading={loading}
            />

            <ShippingRow
              label="AIR"
              count={counts.air}
              largest={largestShippingCount}
              color="#DB8A18"
              loading={loading}
            />
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
          <Typography component="h2" variant="h6" fontWeight={700}>
            Daily tasks
          </Typography>

          <Box sx={{ display: "grid", gap: 1, mt: 1.5 }}>
            {dailyTasks.map((task) => (
              <Button
                key={task.path}
                component={RouterLink}
                to={task.path}
                variant="contained"
                disableElevation
                sx={{
                  minHeight: 38,
                  bgcolor: task.color,
                  color: "#fff",
                  textTransform: "none",
                  fontWeight: 600,
                  "&:hover": {
                    bgcolor: task.color,
                    filter: "brightness(0.92)",
                  },
                }}
              >
                {task.label}
              </Button>
            ))}
          </Box>
        </Paper>
      </Box>
    </Stack>
  );
}
