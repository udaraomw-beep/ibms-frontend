import { useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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

import api from "../../services/api.js";

const PENDING_KEY = "ibms.mixing.pending-transfer.v1";

function errorMessage(error) {
  return (
    error.response?.data?.message ||
    error.message ||
    "The request could not be completed."
  );
}

function fillText(value) {
  if (value == null) return "—";
  return `${Number(value).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}%`;
}

export default function MixingQuantityDialog({ onSaved }) {
  const [open, setOpen] = useState(false);
  const [sourceHU, setSourceHU] = useState("");
  const [destinationHU, setDestinationHU] = useState("");
  const [pair, setPair] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [comments, setComments] = useState("");
  const [preview, setPreview] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const operationLock = useRef(false);
  const destinationInput = useRef(null);

  function resetDraft() {
    setSourceHU("");
    setDestinationHU("");
    setPair(null);
    setQuantities({});
    setComments("");
    setPreview(null);
    setError("");
    setNotice("");
  }

  function openDialog() {
    resetDraft();
    setOpen(true);

    try {
      const saved = sessionStorage.getItem(PENDING_KEY);
      setPending(saved ? JSON.parse(saved) : null);
    } catch {
      setError("The browser could not read the pending transfer record.");
    }
  }

  function closeDialog() {
    if (!operationLock.current) setOpen(false);
  }

  async function run(label, action) {
    if (operationLock.current) return;

    operationLock.current = true;
    setBusy(label);
    setError("");
    setNotice("");

    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      operationLock.current = false;
      setBusy("");
    }
  }

  function clearLoadedData() {
    setPair(null);
    setQuantities({});
    setPreview(null);
    setError("");
    setNotice("");
  }

  function loadCartons() {
    return run("Loading cartons…", async () => {
      clearLoadedData();

      const source = sourceHU.trim();
      const destination = destinationHU.trim();

      if (!/^\d{20}$/.test(source) || !/^\d{20}$/.test(destination)) {
        throw new Error("Enter or scan all 20 digits for each HU.");
      }

      if (source === destination) {
        throw new Error("Choose two different HUs.");
      }

      const [sourceResponse, destinationResponse] = await Promise.all([
        api.get(`/mixing/contents/${source}`),
        api.get(`/mixing/contents/${destination}`),
      ]);

      const from = sourceResponse.data?.data;
      const to = destinationResponse.data?.data;

      if (
        from?.carton?.handling_unit_id !== source ||
        to?.carton?.handling_unit_id !== destination ||
        !Array.isArray(from.contents)
      ) {
        throw new Error("The carton response did not match the scanned HUs.");
      }

      setPair({ from, to });
    });
  }

  function updateQuantity(contentId, value) {
    setQuantities((previous) => ({ ...previous, [contentId]: value }));
    setPreview(null);
    setError("");
    setNotice("");
  }

  function previewTransfer() {
    return run("Checking transfer…", async () => {
      setPreview(null);

      const lines = [];

      for (const item of pair.from.contents) {
        const contentId = String(item.content_id);
        const raw = (quantities[contentId] || "").trim();

        if (raw === "") continue;

        const quantity = Number(raw);

        if (!/^\d+$/.test(raw) || !Number.isSafeInteger(quantity)) {
          throw new Error(`Enter a whole number of pieces for ${item.sku}.`);
        }

        if (quantity === 0) continue;

        if (quantity > Number(item.quantity)) {
          throw new Error(
            `${item.sku} has only ${item.quantity} pieces on this line.`,
          );
        }

        lines.push({ contentId, quantity });
      }

      if (!lines.length) {
        throw new Error("Enter at least one piece to move.");
      }

      const response = await api.post("/mixing/preview", {
        sourceHU: pair.from.carton.handling_unit_id,
        destinationHU: pair.to.carton.handling_unit_id,
        lines,
      });

      const result = response.data?.data;

      if (!result || typeof result.valid !== "boolean") {
        throw new Error("The server did not return a transfer preview.");
      }

      setPreview(result);
    });
  }

  function finishTransfer(requestId) {
    sessionStorage.removeItem(PENDING_KEY);
    setPending(null);
    resetDraft();
    setNotice(`Transfer saved. Request ID: ${requestId}`);
    onSaved();
  }

  async function submitPayload(payload) {
    try {
      const response = await api.post("/mixing/transfer", payload);

      if (response.data?.status !== "success") {
        throw new Error("The server did not confirm the transfer.");
      }
    } catch (err) {
      const status = err.response?.status;
      const body = err.response?.data;

      // A timeout, a duplicate, or an unexpected server response can
      // occur after the transaction commits. Keep the original request.
      if (
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        body?.status === "error" &&
        body.code !== "DUPLICATE_REQUEST"
      ) {
        sessionStorage.removeItem(PENDING_KEY);
        setPending(null);
        setSourceHU(payload.sourceHU);
        setDestinationHU(payload.destinationHU);
        clearLoadedData();
        throw new Error(`${errorMessage(err)} Load both cartons again.`);
      }

      throw new Error(
        `${errorMessage(err)} Check the saved request status below.`,
      );
    }

    finishTransfer(payload.requestId);
  }

  function confirmTransfer() {
    return run("Saving transfer…", async () => {
      if (!preview?.valid || !preview.transferPayload || pending) return;

      if (!globalThis.crypto?.randomUUID) {
        throw new Error(
          "Open the frontend on localhost or HTTPS to create a transfer request ID.",
        );
      }

      const payload = {
        ...preview.transferPayload,
        requestId: crypto.randomUUID(),
        comments: comments.trim(),
      };

      // Save the exact reviewed snapshot before sending the write.
      // A refresh in this tab can then recover the same request ID.
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload));
      setPending(payload);
      await submitPayload(payload);
    });
  }

  function checkStatus(retryIfMissing = false) {
    return run("Checking saved request…", async () => {
      const response = await api.get(`/mixing/requests/${pending.requestId}`);
      const result = response.data?.data;

      if (result?.state === "COMMITTED" && result.confirmed === true) {
        finishTransfer(pending.requestId);
        return;
      }

      if (result?.state !== "NOT_FOUND") {
        throw new Error("The server could not confirm the request status.");
      }

      if (retryIfMissing) {
        // Reuse both the request ID and the original reviewed contents.
        await submitPayload(pending);
      } else {
        setNotice(
          "No committed transfer was found yet. Check again, or retry the same request.",
        );
      }
    });
  }

  const disabled = Boolean(busy);
  const availableLines =
    pair?.from.contents.filter((item) => Number(item.quantity) > 0) || [];

  return (
    <>
      <Button size="small" variant="contained" onClick={openDialog}>
        Enter mixing quantities
      </Button>

      <Dialog open={open} onClose={closeDialog} fullWidth maxWidth="md">
        <DialogTitle>Enter mixing quantities</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}

            {notice && (
              <Alert severity={pending ? "info" : "success"}>{notice}</Alert>
            )}

            {pending ? (
              <Stack spacing={1}>
                <Typography variant="subtitle2">
                  Transfer awaiting confirmation
                </Typography>
                <Typography variant="body2">
                  Source HU: {pending.sourceHU}
                  <br />
                  Destination HU: {pending.destinationHU}
                  <br />
                  Request ID: {pending.requestId}
                </Typography>

                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button
                    disabled={disabled}
                    variant="outlined"
                    onClick={() => checkStatus(false)}
                  >
                    Check request status
                  </Button>
                  <Button disabled={disabled} onClick={() => checkStatus(true)}>
                    Retry same request
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  alignItems={{ sm: "center" }}
                >
                  <TextField
                    autoFocus
                    fullWidth
                    size="small"
                    label="Source HU · take pieces from"
                    value={sourceHU}
                    disabled={disabled}
                    onChange={(event) => {
                      setSourceHU(event.target.value);
                      clearLoadedData();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        destinationInput.current?.focus();
                      }
                    }}
                  />

                  <TextField
                    fullWidth
                    size="small"
                    label="Destination HU · put pieces into"
                    value={destinationHU}
                    inputRef={destinationInput}
                    disabled={disabled}
                    onChange={(event) => {
                      setDestinationHU(event.target.value);
                      clearLoadedData();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        loadCartons();
                      }
                    }}
                  />

                  <Button
                    variant="outlined"
                    disabled={disabled}
                    onClick={loadCartons}
                    sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
                  >
                    Load cartons
                  </Button>
                </Stack>

                {pair && (
                  <>
                    <Typography variant="body2">
                      Source: {pair.from.carton.current_quantity} pieces
                      {" · "}
                      {fillText(pair.from.carton.fill_percentage)} full
                      <br />
                      Destination: {pair.to.carton.current_quantity} pieces
                      {" · "}
                      {fillText(pair.to.carton.fill_percentage)} full
                    </Typography>

                    {availableLines.length === 0 ? (
                      <Alert severity="info">
                        The source HU has no pieces available to transfer.
                      </Alert>
                    ) : (
                      <>
                        <Typography variant="subtitle2">
                          How many pieces are you moving from each source line?
                        </Typography>

                        <TableContainer>
                          <Table size="small" aria-label="Source quantities">
                            <TableHead>
                              <TableRow>
                                <TableCell>SKU</TableCell>
                                <TableCell>PO</TableCell>
                                <TableCell>Origin HU</TableCell>
                                <TableCell align="right">Available</TableCell>
                                <TableCell>Move (pieces)</TableCell>
                              </TableRow>
                            </TableHead>

                            <TableBody>
                              {availableLines.map((item) => (
                                <TableRow key={item.content_id}>
                                  <TableCell>{item.sku}</TableCell>
                                  <TableCell>{item.production_order}</TableCell>
                                  <TableCell>{item.origin_hu}</TableCell>
                                  <TableCell align="right">
                                    {item.quantity}
                                  </TableCell>
                                  <TableCell>
                                    <TextField
                                      size="small"
                                      placeholder="0"
                                      value={quantities[item.content_id] || ""}
                                      disabled={disabled}
                                      onChange={(event) =>
                                        updateQuantity(
                                          item.content_id,
                                          event.target.value,
                                        )
                                      }
                                      slotProps={{
                                        htmlInput: {
                                          inputMode: "numeric",
                                          "aria-label": `Pieces to move for ${item.sku}, line ${item.content_id}`,
                                        },
                                      }}
                                      sx={{ width: 92 }}
                                    />
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>

                        <TextField
                          label="Comments (optional)"
                          fullWidth
                          size="small"
                          value={comments}
                          disabled={disabled}
                          onChange={(event) => setComments(event.target.value)}
                          slotProps={{ htmlInput: { maxLength: 500 } }}
                        />
                      </>
                    )}
                  </>
                )}

                {preview && (
                  <Stack spacing={1}>
                    {(preview.errors || []).map((message, index) => (
                      <Alert key={`error-${index}`} severity="error">
                        {message}
                      </Alert>
                    ))}

                    {(preview.warnings || []).map((message, index) => (
                      <Alert key={`warning-${index}`} severity="warning">
                        {message}
                      </Alert>
                    ))}

                    {preview.valid && (
                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          Preview · moving {preview.summary.transferredQuantity}{" "}
                          pieces
                        </Typography>

                        <Table size="small" aria-label="Transfer preview">
                          <TableHead>
                            <TableRow>
                              <TableCell>Carton</TableCell>
                              <TableCell align="right">Pieces before</TableCell>
                              <TableCell align="right">Pieces after</TableCell>
                              <TableCell align="right">Fill after</TableCell>
                            </TableRow>
                          </TableHead>

                          <TableBody>
                            {[
                              ["Source", preview.source],
                              ["Destination", preview.destination],
                            ].map(([label, carton]) => (
                              <TableRow key={label}>
                                <TableCell>{label}</TableCell>
                                <TableCell align="right">
                                  {carton.quantityBefore}
                                </TableCell>
                                <TableCell align="right">
                                  {carton.quantityAfter}
                                </TableCell>
                                <TableCell align="right">
                                  {fillText(carton.fillAfter)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    )}
                  </Stack>
                )}
              </>
            )}

            {busy && (
              <Typography role="status" variant="body2">
                {busy}
              </Typography>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={closeDialog} disabled={disabled}>
            Close
          </Button>

          {!pending && availableLines.length > 0 && (
            <Button
              variant="outlined"
              onClick={previewTransfer}
              disabled={disabled}
            >
              Preview transfer
            </Button>
          )}

          {!pending && preview?.valid && preview.transferPayload && (
            <Button
              variant="contained"
              onClick={confirmTransfer}
              disabled={disabled}
            >
              Confirm transfer
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
