import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

import SentCartonContents from "./SentCartonContents.jsx";

import DailyHUOutReport from "./DailyHUOutReport.jsx";

const sentTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function formatSentTime(value) {
  if (value == null || value === "") return "—";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : sentTimeFormat.format(date);
}

export default function StockSentHistory() {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState({
    search: "",
    page: 1,
    limit: 25,
  });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const search = searchText.trim();

    if (search === query.search) return;

    const timer = setTimeout(
      () => {
        setQuery((previous) => ({
          ...previous,
          search,
          page: 1,
        }));
      },
      search ? 250 : 0,
    );

    return () => clearTimeout(timer);
  }, [searchText, query.search]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/stock-history", {
          params: query,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const body = response.data;

        if (
          body?.status !== "success" ||
          !Array.isArray(body.data) ||
          !body.summary ||
          !body.pagination
        ) {
          throw new Error("The server returned an invalid history response.");
        }

        setResult(body);
      } catch (err) {
        if (controller.signal.aborted) return;

        setResult(null);
        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not load Stock Sent History.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadHistory();
    return () => controller.abort();
  }, [query, refreshVersion]);

  const pending = loading || searchText.trim() !== query.search;
  const rows = result?.data ?? [];
  const summary = result?.summary;
  const pagination = result?.pagination;

  function refresh() {
    setRefreshVersion((previous) => previous + 1);
  }

  function changePage(_, nextPage) {
    setQuery((previous) => ({
      ...previous,
      page: nextPage + 1,
    }));
  }

  function changeRowsPerPage(event) {
    const limit = Number(event.target.value);

    setQuery((previous) => ({
      ...previous,
      limit,
      page: 1,
    }));
  }

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        spacing={1}
      >
        <Typography variant="h5" fontWeight={700}>
          Stock Sent History
        </Typography>

        <DailyHUOutReport />
      </Stack>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <TextField
            fullWidth
            size="small"
            label="Search sent stock"
            placeholder="Enter a carton HU number or batch ID"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />

          <Button
            variant="text"
            disabled={!searchText}
            onClick={() => setSearchText("")}
          >
            Clear
          </Button>

          <Button variant="outlined" onClick={refresh} disabled={pending}>
            Refresh
          </Button>
        </Stack>
      </Paper>

      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={refresh}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Box sx={{ px: 1.5, py: 1 }}>
          <Typography variant="body2" aria-live="polite">
            {pending
              ? "Loading sent stock…"
              : summary
                ? `${summary.totalHUs} sent cartons · ${summary.totalBatches} batches · ${summary.totalPieces} pieces`
                : "Stock sent history unavailable"}
          </Typography>
        </Box>

        {pending && <LinearProgress aria-label="Loading sent stock" />}

        <TableContainer sx={{ maxHeight: "60vh" }}>
          <Table size="small" stickyHeader aria-label="Stock sent history">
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
                <TableCell>Carton HU number</TableCell>
                <TableCell>Batch ID</TableCell>
                <TableCell align="right">Pieces</TableCell>
                <TableCell>Sent date and time (Sri Lanka)</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {!pending &&
                rows.map((row) => (
                  <TableRow
                    key={`${row.batch_id}-${row.handling_unit_id}`}
                    hover
                  >
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <SentCartonContents
                        hu={row.handling_unit_id}
                        batchId={row.batch_id}
                      />
                    </TableCell>

                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {row.batch_id}
                    </TableCell>

                    <TableCell align="right">{row.pieces}</TableCell>

                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatSentTime(row.sent_at)}
                    </TableCell>
                  </TableRow>
                ))}

              {!pending && !error && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                    {query.search
                      ? "No sent cartons match this search."
                      : "No stock has been sent yet."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {pagination && (
          <TablePagination
            component="div"
            count={pagination.total}
            page={pagination.page - 1}
            rowsPerPage={query.limit}
            rowsPerPageOptions={[10, 25, 50, 100]}
            disabled={pending}
            onPageChange={changePage}
            onRowsPerPageChange={changeRowsPerPage}
          />
        )}
      </Paper>
    </Stack>
  );
}
