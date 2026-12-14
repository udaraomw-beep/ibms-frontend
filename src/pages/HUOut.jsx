import { useEffect, useRef, useState } from "react";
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
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

const BASE = "/hu-out";
const huPattern = /^\d{20}$/;
const numberFormat = new Intl.NumberFormat("en-GB");

const scanLabels = {
  ADDED: "Added",
  ALREADY_QUEUED: "Already queued",
  ALREADY_SENT: "Already sent",
};

function parseScans(text) {
  const entries = text.trim().split(/\s+/).filter(Boolean);
  const unique = [...new Set(entries)];
  return { unique, repeats: entries.length - unique.length };
}

function errorMessage(error) {
  return (
    error.response?.data?.message ||
    error.message ||
    "HU-Out could not verify the operation."
  );
}

async function getQueue(signal) {
  const { data } = await api.get(`${BASE}/queue`, { signal });

  if (data?.status !== "success" || !Array.isArray(data.data)) {
    throw new Error("The server returned an invalid queue. Refresh again.");
  }

  return data.data;
}

async function postAction(action, body) {
  const { data } = await api.post(`${BASE}/${action}`, body);

  if (data?.status !== "success" || !data.data) {
    throw new Error("The server response was incomplete. Refresh the queue.");
  }

  return data.data;
}

export default function HUOut() {
  const [text, setText] = useState("");
  const [queue, setQueue] = useState([]);
  const [queueReady, setQueueReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [results, setResults] = useState([]);
  const [notice, setNotice] = useState(null);
  const actionLock = useRef(false);
  const scanRun = useRef(null);

  const { unique, repeats } = parseScans(text);
  const pieces = queue.reduce((total, row) => total + Number(row.pieces), 0);

  useEffect(() => {
    const controller = new AbortController();

    getQueue(controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        setQueue(rows);
        setQueueReady(true);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setNotice({ severity: "error", message: errorMessage(error) });
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });

    return () => {
      controller.abort();
      // Stop issuing further scans if the operator leaves this page.
      if (scanRun.current) scanRun.current.stopped = true;
    };
  }, []);

  async function refreshQueue() {
    try {
      const rows = await getQueue();
      setQueue(rows);
      setQueueReady(true);
    } catch (error) {
      setQueueReady(false);
      throw error;
    }
  }

  async function runAction(work) {
    if (actionLock.current) return;

    actionLock.current = true;
    setBusy(true);
    setNotice(null);

    try {
      await work();
    } catch (error) {
      setNotice({ severity: "error", message: errorMessage(error) });
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function addScans() {
    const list = unique;
    if (!list.length) return;

    await runAction(async () => {
      const run = { stopped: false };
      scanRun.current = run;

      const scanResults = [];
      let index = 0;
      let interruption = "";

      setResults([]);

      for (; index < list.length; index += 1) {
        if (run.stopped) return;

        const hu = list[index];

        if (!huPattern.test(hu)) {
          scanResults.push({
            hu,
            result: "Skipped",
            reason: "HU must contain exactly 20 digits.",
          });
          continue;
        }

        try {
          const row = await postAction("scan", { hu });
          const label = scanLabels[row.scan_result];

          if (!label) {
            throw new Error(
              "Unexpected scan response. Check that migration 012 is installed, then refresh.",
            );
          }

          scanResults.push({ hu, result: label, reason: row.message });
        } catch (error) {
          const code = Number(error.response?.data?.code);

          // These errors apply only to this barcode.
          if ([54003, 54004, 54005].includes(code)) {
            scanResults.push({
              hu,
              result: "Skipped",
              reason: errorMessage(error),
            });
            continue;
          }

          // Keep this barcode when its outcome is uncertain.
          interruption = errorMessage(error);
          break;
        }
      }

      if (run.stopped) return;
      scanRun.current = null;

      const remaining = list.slice(index);
      setText(remaining.join("\n"));
      setResults(scanResults);

      const added = scanResults.filter((row) => row.result === "Added").length;
      const skipped = scanResults.filter(
        (row) => row.result === "Skipped",
      ).length;
      const alreadyProcessed = scanResults.length - added - skipped;

      setNotice(
        interruption
          ? {
              severity: "warning",
              message: `${interruption} ${remaining.length} entries kept for review.`,
            }
          : {
              severity: skipped ? "warning" : "success",
              message:
                `${added} added · ${alreadyProcessed} already queued or sent` +
                ` · ${skipped} skipped.`,
            },
      );

      await refreshQueue();
    });
  }

  async function sendStock() {
    if (!queueReady || !queue.length) return;

    const batchId = queue[0].batch_id;
    const expectedCount = queue.length;

    await runAction(async () => {
      try {
        const row = await postAction("send", { batchId, expectedCount });

        setNotice({
          severity: "success",
          message: `${row.message} ${row.carton_count} cartons · Batch ${row.batch_id}.`,
        });
      } finally {
        await refreshQueue();
      }
    });
  }

  async function returnHU(row) {
    await runAction(async () => {
      try {
        const result = await postAction("return", {
          hu: row.handling_unit_id,
          batchId: row.batch_id,
          queueEntryId: row.queue_entry_id,
        });

        setNotice({
          severity: "success",
          message:
            result.message ||
            `Returned ${row.handling_unit_id} to active stock.`,
        });
      } finally {
        await refreshQueue();
      }
    });
  }

  function removeTypedHU(hu) {
    const kept = text
      .trim()
      .split(/\s+/)
      .filter((entry) => entry !== hu);
    setText(kept.join("\n"));
  }

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Typography variant="h5" fontWeight={700}>
        HU-Out
      </Typography>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1.25}>
          <TextField
            label="HU numbers"
            placeholder="Scan each HU on a new line or paste a list from Excel"
            multiline
            minRows={3}
            maxRows={8}
            fullWidth
            value={text}
            disabled={busy}
            onChange={(event) => setText(event.target.value)}
            helperText="Click Add scanned HUs to queue the cartons. Click Send to stock when the batch is ready."
            slotProps={{ inputLabel: { shrink: true } }}
          />

          <Typography variant="body2">
            {unique.length} unique entries · {repeats} repeated entries
          </Typography>

          {unique.length > 0 && (
            <TableContainer sx={{ maxHeight: 185 }}>
              <Table size="small" stickyHeader aria-label="HUs to submit">
                <TableHead>
                  <TableRow>
                    <TableCell>HU to submit</TableCell>
                    <TableCell>Barcode check</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {unique.map((hu) => (
                    <TableRow key={hu}>
                      <TableCell>{hu}</TableCell>
                      <TableCell>
                        {huPattern.test(hu) ? "20 digits" : "Invalid barcode"}
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          disabled={busy}
                          onClick={() => removeTypedHU(hu)}
                        >
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
            <Button
              variant="contained"
              onClick={addScans}
              disabled={busy || !queueReady || !unique.length}
            >
              Add scanned HUs
            </Button>

            <Button
              variant="outlined"
              disabled={busy || !repeats}
              onClick={() => setText(unique.join("\n"))}
            >
              Remove duplicates
            </Button>

            <Button disabled={busy || !text} onClick={() => setText("")}>
              Clear typed list
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {busy && <LinearProgress aria-label="Updating HU-Out" />}
      {notice && <Alert severity={notice.severity}>{notice.message}</Alert>}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1.25}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Typography variant="subtitle1" fontWeight={700}>
              Outgoing queue
              {queueReady &&
                ` · ${numberFormat.format(queue.length)} cartons · ${numberFormat.format(pieces)} pieces`}
            </Typography>

            <Box sx={{ flexGrow: 1 }} />

            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => runAction(refreshQueue)}
            >
              Refresh queue
            </Button>

            <Button
              variant="contained"
              disabled={busy || !queueReady || !queue.length}
              onClick={sendStock}
            >
              Send to stock
            </Button>
          </Stack>

          <TableContainer sx={{ maxHeight: 360 }}>
            <Table size="small" stickyHeader aria-label="Outgoing queue">
              <TableHead>
                <TableRow>
                  <TableCell>HU number</TableCell>
                  <TableCell>Desk</TableCell>
                  <TableCell align="right">Pieces</TableCell>
                  <TableCell align="right">Fill</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {queue.map((row) => (
                  <TableRow key={row.queue_entry_id}>
                    <TableCell>{row.handling_unit_id}</TableCell>
                    <TableCell>{row.desk_location_name || "—"}</TableCell>
                    <TableCell align="right">{row.pieces}</TableCell>
                    <TableCell align="right">
                      {Number(row.fill_percentage).toLocaleString("en-GB", {
                        maximumFractionDigits: 2,
                      })}
                      %
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        color="warning"
                        size="small"
                        disabled={busy || !queueReady}
                        onClick={() => returnHU(row)}
                      >
                        Return to active stock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}

                {queueReady && !queue.length && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      The outgoing queue is empty.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Paper>

      {results.length > 0 && (
        <Paper component="details" variant="outlined">
          <Box
            component="summary"
            sx={{
              px: 2,
              py: 1,
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "text.primary",
              "&::marker": { color: "primary.main" },
              "&:focus-visible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: -2,
              },
            }}
          >
            Last scan results ({numberFormat.format(results.length)})
          </Box>

          <TableContainer sx={{ maxHeight: 220 }}>
            <Table size="small" stickyHeader aria-label="Last scan results">
              <TableHead>
                <TableRow>
                  <TableCell>HU number</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell>Reason</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {results.map((row) => (
                  <TableRow key={row.hu} hover>
                    <TableCell>{row.hu}</TableCell>
                    <TableCell>{row.result}</TableCell>
                    <TableCell>{row.reason}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Stack>
  );
}
