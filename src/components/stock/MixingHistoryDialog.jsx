import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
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

import api from "../../services/api.js";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function errorMessage(error) {
  return (
    error.response?.data?.message ||
    error.message ||
    "Unable to load mixing history."
  );
}

// The list and details endpoints return different response shapes.
// This hook handles loading, retry, and cancellation for either request.
function useHistoryRequest(path, page, limit, search) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(null);
  const requestKey = JSON.stringify([path, page, limit, search, attempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await api.get(path, {
          signal: controller.signal,
          params: page === undefined ? undefined : { page, limit, search },
        });

        const body = response.data;

        if (body?.status !== "success") {
          throw new Error(
            body?.message || "Unexpected mixing history response.",
          );
        }

        if (page === undefined) {
          if (!body.data?.transaction || !Array.isArray(body.data.details)) {
            throw new Error(
              "The server returned incomplete transaction details.",
            );
          }
        } else if (
          !Array.isArray(body.data) ||
          !Number.isSafeInteger(body.pagination?.total) ||
          body.pagination.total < 0
        ) {
          throw new Error("The server returned an invalid history list.");
        }

        if (!controller.signal.aborted) {
          setState({ requestKey, body, error: "" });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ requestKey, body: null, error: errorMessage(error) });
        }
      }
    }

    load();
    return () => controller.abort();
  }, [path, page, limit, search, requestKey]);

  const current = state?.requestKey === requestKey ? state : null;

  return {
    loading: current === null,
    body: current?.body,
    error: current?.error || "",
    retry: () => setAttempt((previous) => previous + 1),
  };
}

function LoadError({ message, onRetry }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

function TransactionDetails({ id }) {
  const { loading, body, error, retry } = useHistoryRequest(
    `/mixing/history/${encodeURIComponent(id)}`,
  );

  if (loading)
    return <LinearProgress aria-label="Loading transaction details" />;
  if (error) return <LoadError message={error} onRetry={retry} />;

  const { transaction, details } = body.data;

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="subtitle2">
          {transaction.operation_type} · {formatDate(transaction.created_at)}{" "}
          (Sri Lanka)
        </Typography>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          Request ID: {transaction.request_id}
        </Typography>
        <Typography variant="body2">
          Performed by: {transaction.performed_by || "—"}
        </Typography>
        <Typography variant="body2">
          Comments: {transaction.comments || "—"}
        </Typography>
      </Box>

      {details.length === 0 ? (
        <Alert severity="info">
          This transaction has no recorded content lines.
        </Alert>
      ) : (
        <>
          <Box>
            <Typography variant="body2">
              Source HU: {details[0].source_hu}
            </Typography>
            <Typography variant="body2">
              Destination HU: {details[0].destination_hu}
            </Typography>
          </Box>

          <TableContainer>
            <Table size="small" aria-label="Transferred content lines">
              <TableHead>
                <TableRow>
                  <TableCell>SKU</TableCell>
                  <TableCell>PO</TableCell>
                  <TableCell>Origin HU</TableCell>
                  <TableCell align="right">Pieces moved</TableCell>
                  <TableCell align="right">
                    Source line before → after
                  </TableCell>
                  <TableCell align="right">
                    Destination line before → after
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {details.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{line.sku}</TableCell>
                    <TableCell>{line.production_order || "—"}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {line.origin_hu || "—"}
                    </TableCell>
                    <TableCell align="right">
                      {line.quantity_transferred}
                    </TableCell>
                    <TableCell align="right">
                      {line.source_qty_before} → {line.source_qty_after}
                    </TableCell>
                    <TableCell align="right">
                      {line.destination_qty_before} →{" "}
                      {line.destination_qty_after}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Stack>
  );
}

function HistoryList({ onView }) {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1, limit: 10 });

  useEffect(() => {
    const search = searchText.trim();
    if (search === query.search) return;

    const timer = setTimeout(
      () => {
        setQuery((previous) => ({ ...previous, search, page: 1 }));
      },
      search ? 300 : 0,
    );

    return () => clearTimeout(timer);
  }, [searchText, query.search]);

  const { loading, body, error, retry } = useHistoryRequest(
    "/mixing/history",
    query.page,
    query.limit,
    query.search,
  );

  const searching = searchText.trim() !== query.search;
  const waiting = loading || searching;

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="Search mixing history"
          placeholder="HU, SKU, PO, transaction ID, request ID or comment"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 200 } }}
        />
        <Button size="small" onClick={retry} disabled={waiting}>
          Refresh
        </Button>
      </Stack>

      {waiting ? (
        <LinearProgress aria-label="Loading mixing history" />
      ) : error ? (
        <LoadError message={error} onRetry={retry} />
      ) : (
        <>
          <TableContainer sx={{ maxHeight: "52vh" }}>
            <Table stickyHeader size="small" aria-label="Mixing history">
              <TableHead>
                <TableRow>
                  <TableCell>ID</TableCell>
                  <TableCell>Date and time (Sri Lanka)</TableCell>
                  <TableCell>Source HU</TableCell>
                  <TableCell>Destination HU</TableCell>
                  <TableCell align="right">Pieces moved</TableCell>
                  <TableCell align="right">Content lines</TableCell>
                  <TableCell align="right">Details</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {body.data.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.id}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDate(row.created_at)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {row.source_hu}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {row.destination_hu}
                    </TableCell>
                    <TableCell align="right">
                      {row.transferred_quantity}
                    </TableCell>
                    <TableCell align="right">{row.content_lines}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        aria-label={`View transaction ${row.id}`}
                        onClick={() => onView(row.id)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}

                {body.data.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                      {query.search
                        ? "No transfers match your search."
                        : "No mixing transfers have been recorded."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={body.pagination.total}
            page={query.page - 1}
            rowsPerPage={query.limit}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onPageChange={(_, index) =>
              setQuery((previous) => ({ ...previous, page: index + 1 }))
            }
            onRowsPerPageChange={(event) => {
              const limit = Number(event.target.value);
              setQuery((previous) => ({ ...previous, limit, page: 1 }));
            }}
          />
        </>
      )}
    </Stack>
  );
}

export default function MixingHistoryDialog() {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  function openHistory() {
    setSelectedId(null);
    setOpen(true);
  }

  return (
    <>
      <Button variant="outlined" size="small" onClick={openHistory}>
        Mixing history
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="lg"
        aria-labelledby="mixing-history-title"
      >
        <DialogTitle id="mixing-history-title">
          {selectedId === null
            ? "Mixing history"
            : `Mixing transaction #${selectedId}`}
        </DialogTitle>

        <DialogContent dividers>
          {open && (
            <>
              <Box hidden={selectedId !== null}>
                <HistoryList onView={setSelectedId} />
              </Box>

              {selectedId !== null && <TransactionDetails id={selectedId} />}
            </>
          )}
        </DialogContent>

        <DialogActions>
          {selectedId !== null && (
            <Button onClick={() => setSelectedId(null)}>Back to history</Button>
          )}
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
