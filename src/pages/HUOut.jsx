import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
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

import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import api from "../services/api.js";

const BASE = "/hu-out";
const huPattern = /^\d{20}$/;
const numberFormat = new Intl.NumberFormat("en-GB");

const finalResults = {
  ADDED: "Carton added",
  ALREADY_QUEUED: "Already queued",
  ALREADY_SENT: "Already sent",
};

function messageOf(error) {
  return (
    error.response?.data?.message ||
    error.message ||
    "HU-Out could not verify the operation."
  );
}

async function post(action, body) {
  const response = await api.post(`${BASE}/${action}`, body);
  if (response.data?.status !== "success" || !response.data.data) {
    throw new Error("Incomplete HU-Out response. Refresh the queue.");
  }
  return response.data.data;
}

export default function HUOut() {
  const [desk, setDesk] = useState(null);
  const [deskDialog, setDeskDialog] = useState(true);
  const [deskError, setDeskError] = useState("");
  const [qr, setQr] = useState("");
  const deskLock = useRef(false);
  const [checkingDesk, setCheckingDesk] = useState(false);
  const deskInputRef = useRef(null);
  const [input, setInput] = useState("");
  const [current, setCurrent] = useState([]);
  const [options, setOptions] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [paused, setPaused] = useState(false);
  const [queue, setQueue] = useState([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [history, setHistory] = useState([]);

  const inputRef = useRef(null);
  const pending = useRef([]);
  const currentBox = useRef([]);
  const choices = useRef([]);
  const locked = useRef(false);
  const stopped = useRef(false);
  const mounted = useRef(false);
  const queueReady = useRef(false);
  const historyId = useRef(0);

  const pieces = queue.reduce((sum, row) => sum + Number(row.pieces), 0);
  const unfinished =
    current.length > 0 || pendingCount > 0 || input.trim().length > 0;

  function updateBox(labels, destinations = []) {
    currentBox.current = labels;
    choices.current = destinations;
    setCurrent(labels);
    setOptions(destinations);
  }

  function pause(value) {
    stopped.current = value;
    setPaused(value);
  }

  function remember(result, detail) {
    const entry = { id: ++historyId.current, result, detail };
    setHistory((previous) => [entry, ...previous].slice(0, 100));
  }

  async function refreshQueue(signal) {
    try {
      const response = await api.get(`${BASE}/queue`, { signal });
      if (!mounted.current || signal?.aborted) return;

      if (
        response.data?.status !== "success" ||
        !Array.isArray(response.data.data)
      ) {
        throw new Error("Invalid queue response.");
      }

      setQueue(response.data.data);
      queueReady.current = true;
      setReady(true);
    } catch (error) {
      if (!mounted.current || signal?.aborted) return;
      queueReady.current = false;
      setReady(false);
      throw error;
    }
  }

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();

    refreshQueue(controller.signal).catch((error) => {
      if (mounted.current && !controller.signal.aborted) {
        setNotice({ severity: "error", message: messageOf(error) });
      }
    });

    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (desk && ready) inputRef.current?.focus();
    else if (deskDialog && !checkingDesk) deskInputRef.current?.focus();
  }, [desk, ready, checkingDesk, deskDialog]);

  async function scanDesk(value) {
    if (deskLock.current || locked.current) return;
    const qrValue = value.trim();
    if (!qrValue) return;
    deskLock.current = true;
    setCheckingDesk(true);
    setDeskError("");
    try {
      const selected = await post("desk", { qrValue });
      if (!mounted.current) return;
      if (
        selected.qrValue !== "DESK-01" ||
        !selected.workDate ||
        !selected.locationName
      ) {
        throw new Error("The desk response is incomplete. Scan DESK-01 again.");
      }
      setDesk(selected);
      setDeskDialog(false);
      setNotice({
        severity: "success",
        message:
          "Desk ready. " +
          (stopped.current
            ? "Continue the unfinished carton below."
            : "Scan the first carton sticker."),
      });
    } catch (error) {
      if (mounted.current) setDeskError(messageOf(error));
    } finally {
      deskLock.current = false;
      if (mounted.current) {
        setCheckingDesk(false);
        setQr("");
      }
    }
  }

  useEffect(() => {
    if (!deskDialog || qr.trim() !== "DESK-01" || checkingDesk) return;
    const timer = setTimeout(() => void scanDesk(qr), 180);
    return () => clearTimeout(timer);
  }, [qr, deskDialog, checkingDesk, busy]);

  function acceptResponse(row, labels) {
    if (row.scan_result === "WAITING") {
      updateBox(labels, row.completeOptions || []);
      setNotice({ severity: "info", message: row.message });
      return false;
    }

    const result = finalResults[row.scan_result];
    if (!result) {
      throw new Error("Unexpected scan response. Refresh and retry.");
    }

    const detail = `${labels.join(" / ")} · ${row.message || result}`;
    remember(result, detail);
    updateBox([]);
    setNotice({
      severity: row.scan_result === "ADDED" ? "success" : "info",
      message: `${result}. ${row.message || ""}`.trim(),
    });
    return true;
  }

  async function processScans(chosenHU = null) {
    if (!desk || locked.current || !queueReady.current || stopped.current)
      return;

    locked.current = true;
    setBusy(true);
    let queueChanged = false;

    try {
      if (chosenHU) {
        const labels = currentBox.current;
        const row = await post("resolve", { labels, chosenHU, desk });
        if (!mounted.current) return;
        queueChanged = acceptResponse(row, labels);
      }

      while (pending.current.length && mounted.current) {
        const hu = pending.current[0];

        if (!huPattern.test(hu)) {
          throw new Error(`"${hu}" must contain exactly 20 digits.`);
        }

        if (currentBox.current.includes(hu)) {
          setNotice({
            severity: "info",
            message:
              "Sticker already scanned on this box. Scan the next sticker.",
          });
        } else {
          const labels = [...currentBox.current, hu];
          const row = await post("resolve", { labels, desk });
          if (!mounted.current) return;
          if (acceptResponse(row, labels)) queueChanged = true;
        }

        // Remove a sticker only after its result is known.
        pending.current.shift();
        setPendingCount(pending.current.length);

        // An exact match and a larger possible carton both exist.
        // Keep later scans buffered until the operator resolves the boundary.
        if (choices.current.length && pending.current.length) {
          pause(true);
          break;
        }
      }
    } catch (error) {
      if (mounted.current) {
        pause(true);
        if (error.response?.data?.code === "DESK_SCAN_REQUIRED") {
          setDesk(null);
          setDeskError(messageOf(error));
          setDeskDialog(true);
          setQr("");
        }
        const message = messageOf(error);
        remember("Review", message);
        setNotice({ severity: "warning", message });
      }
    } finally {
      if (mounted.current && queueChanged) {
        try {
          await refreshQueue();
        } catch (error) {
          setNotice({ severity: "error", message: messageOf(error) });
        }
      }

      locked.current = false;
      if (mounted.current) {
        setBusy(false);
        inputRef.current?.focus();

        // A scanner can deliver another label during the queue refresh.
        if (
          pending.current.length &&
          !stopped.current &&
          queueReady.current &&
          !choices.current.length
        ) {
          void processScans();
        }
      }
    }
  }

  function enqueue(raw) {
    if (!desk || !ready) return;
    const entries = raw.trim().split(/\s+/).filter(Boolean);
    if (!entries.length) return;

    pending.current.push(...entries);
    setPendingCount(pending.current.length);
    setInput("");

    if (!stopped.current) void processScans();
  }

  function resume(chosenHU = null) {
    pause(false);
    void processScans(chosenHU);
  }

  function discardNext() {
    if (locked.current || !pending.current.length) return;
    pending.current.shift();
    setPendingCount(pending.current.length);
    pause(false);
    setNotice({
      severity: "info",
      message: "Sticker removed from the waiting list.",
    });
    if (pending.current.length && !choices.current.length) void processScans();
    inputRef.current?.focus();
  }

  function clearUnfinished() {
    if (locked.current) return;
    pending.current = [];
    setPendingCount(0);
    setInput("");
    updateBox([]);
    pause(false);
    setNotice({ severity: "info", message: "Ready to scan a new box." });
    inputRef.current?.focus();
  }

  async function queueAction(action, body) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);

    try {
      if (action) {
        const row = await post(action, body);
        if (!mounted.current) return;
        setNotice({ severity: "success", message: row.message });
      }
    } catch (error) {
      if (mounted.current) {
        setNotice({ severity: "error", message: messageOf(error) });
      }
    } finally {
      try {
        if (mounted.current) await refreshQueue();
      } catch (error) {
        setNotice({ severity: "error", message: messageOf(error) });
      }
      locked.current = false;
      if (mounted.current) {
        setBusy(false);
        inputRef.current?.focus();
        if (
          pending.current.length &&
          !stopped.current &&
          !choices.current.length
        ) {
          void processScans();
        }
      }
    }
  }

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <Typography variant="h5" fontWeight={700}>
        HU-Out
      </Typography>

      <Paper variant="outlined" sx={{ p: 2 }}>
        {desk ? (
          <Typography>
            Active HU-Out location <strong>{desk.locationName}</strong> ·{" "}
            {desk.workDate}
          </Typography>
        ) : (
          <Button onClick={() => setDeskDialog(true)}>
            Scan desk location
          </Button>
        )}
      </Paper>

      <Dialog
        open={deskDialog}
        fullWidth
        maxWidth="xs"
        disableRestoreFocus
        aria-labelledby="out-desk-title"
        onClose={() => {
          if (!deskLock.current) setDeskDialog(false);
        }}
        slotProps={{
          transition: {
            onEntered: () => deskInputRef.current?.focus(),
            onExited: () => inputRef.current?.focus(),
          },
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void scanDesk(qr);
          }}
        >
          <DialogTitle id="out-desk-title" textAlign="center">
            Scan Desk Location
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} alignItems="center" sx={{ pt: 2 }}>
              <QrCodeScannerIcon color="primary" sx={{ fontSize: 80 }} />
              <Typography>
                Scan your desk sticker or type the desk code.
              </Typography>
              <TextField
                autoFocus
                fullWidth
                inputRef={deskInputRef}
                label="Desk Location"
                placeholder="DESK-01"
                value={qr}
                disabled={checkingDesk}
                onChange={(event) => {
                  const value = event.target.value;
                  setQr(value);
                  setDeskError("");
                }}
              />
              {deskError && <Alert severity="warning">{deskError}</Alert>}
              {checkingDesk && (
                <LinearProgress
                  sx={{ width: "100%" }}
                  aria-label="Checking desk"
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button
              disabled={checkingDesk}
              onClick={() => setDeskDialog(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={checkingDesk || !qr.trim()}>
              Use desk
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1.25}>
          <TextField
            fullWidth
            inputRef={inputRef}
            label="Scan HU sticker"
            helperText="Scan all stickers on one box in any order. When Carton added appears, start the next box."
            value={input}
            disabled={!ready || !desk}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                enqueue(
                  event.currentTarget.querySelector("input")?.value ?? input,
                );
              }
            }}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text");
              if (/\s/.test(pasted.trim())) {
                event.preventDefault();
                enqueue(pasted);
              }
            }}
          />

          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button
              variant="outlined"
              disabled={!desk || !ready || !input.trim()}
              onClick={() => enqueue(input)}
            >
              Read sticker
            </Button>

            {(current.length > 0 || pendingCount > 0 || paused) && (
              <Button disabled={busy} onClick={clearUnfinished}>
                Clear unfinished scans
              </Button>
            )}
          </Stack>

          {current.length > 0 && (
            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
              Current box · {current.join(" / ")}
            </Typography>
          )}

          {pendingCount > 0 && (
            <Typography variant="body2">
              Waiting stickers · {pendingCount}
              {paused && ` · Next: ${pending.current[0]}`}
            </Typography>
          )}

          {options.length > 0 && (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              {options.map((hu) => (
                <Button
                  key={hu}
                  variant="outlined"
                  disabled={!desk || busy || !ready}
                  onClick={() => resume(hu)}
                >
                  Finish box {hu}
                </Button>
              ))}
            </Stack>
          )}

          {paused && pendingCount > 0 && (
            <Stack direction="row" spacing={1}>
              <Button
                disabled={!desk || busy || !ready}
                onClick={() => resume()}
              >
                Read next waiting sticker
              </Button>
              <Button disabled={busy} onClick={discardNext}>
                Remove next sticker
              </Button>
            </Stack>
          )}
        </Stack>
      </Paper>

      {busy && <LinearProgress aria-label="Processing HU-Out" />}
      {notice && <Alert severity={notice.severity}>{notice.message}</Alert>}

      {history.length > 0 && (
        <Paper component="details" variant="outlined" sx={{ p: 1.5 }}>
          <Typography
            component="summary"
            sx={{ cursor: "pointer", fontWeight: 700 }}
          >
            Last scan results ({history.length})
          </Typography>
          <TableContainer sx={{ maxHeight: 200 }}>
            <Table size="small" aria-label="Last scan results">
              <TableBody>
                {history.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.result}</TableCell>
                    <TableCell>{row.detail}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1.25}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Typography variant="subtitle1" fontWeight={700}>
              Outgoing queue
              {ready &&
                ` · ${numberFormat.format(queue.length)} cartons · ${numberFormat.format(pieces)} pieces`}
            </Typography>

            <Box sx={{ flexGrow: 1 }} />

            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => queueAction(null)}
            >
              Refresh queue
            </Button>

            <Button
              variant="contained"
              disabled={
                !desk || busy || !ready || !queue.length || unfinished || paused
              }
              onClick={() =>
                queueAction("send", {
                  batchId: queue[0].batch_id,
                  expectedCount: queue.length,
                })
              }
            >
              Send to stock
            </Button>
          </Stack>

          <TableContainer sx={{ maxHeight: 360 }}>
            <Table size="small" stickyHeader aria-label="Outgoing queue">
              <TableHead>
                <TableRow>
                  <TableCell>Carton HU</TableCell>
                  <TableCell>HU-In location</TableCell>
                  <TableCell>HU-Out location</TableCell>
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
                    <TableCell>
                      {row.hu_out_desk_location_name || "—"}
                    </TableCell>
                    <TableCell align="right">{row.pieces}</TableCell>
                    <TableCell align="right">
                      {Number(row.fill_percentage).toLocaleString("en-GB", {
                        maximumFractionDigits: 2,
                      })}
                      %
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        color="warning"
                        disabled={
                          !desk || busy || !ready || unfinished || paused
                        }
                        onClick={() =>
                          queueAction("return", {
                            hu: row.handling_unit_id,
                            batchId: row.batch_id,
                            queueEntryId: row.queue_entry_id,
                          })
                        }
                      >
                        Return to active stock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}

                {ready && !queue.length && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      The outgoing queue is empty.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </Paper>
    </Stack>
  );
}
