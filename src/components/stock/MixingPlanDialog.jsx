import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import api from "../../services/api.js";
import "./MixingPlanDialog.css";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
  timeStyle: "short",
});

function PlanSheet({ preview }) {
  const total = preview.data.reduce((sum, row) => sum + row.quantity, 0);

  return (
    <section className="mix-plan-sheet">
      <h2>Omegaline IBMS · Mixing instructions</h2>
      <p>
        Test draft · {dateFormat.format(new Date(preview.generatedAt))} (Sri
        Lanka) · {preview.data.length} moves · {total} pieces
      </p>

      <table className="mix-plan-table">
        <thead>
          <tr>
            <th>No.</th>
            <th>Take from HU</th>
            <th>PO</th>
            <th>SKU</th>
            <th>Move pieces</th>
            <th>Put into HU</th>
            <th>Source qty after</th>
            <th>Destination qty after</th>
            <th>Fill after</th>
          </tr>
        </thead>
        <tbody>
          {preview.data.map((row, index) => (
            <tr key={row.sourceHU}>
              <td>{index + 1}</td>
              <td className="mix-plan-hu">{row.sourceHU}</td>
              <td>{row.po}</td>
              <td>{row.sku}</td>
              <td>
                <strong>{row.quantity}</strong>
              </td>
              <td className="mix-plan-hu">{row.destinationHU}</td>
              <td>{row.sourceAfter}</td>
              <td>{row.destinationAfter}</td>
              <td>{row.fillAfter}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function MixingPlanDialog() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const lock = useRef(false);

  async function run(action) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");

    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Request failed.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function generate() {
    return run(async () => {
      setPreview(null);
      setRows([]);
      setLoaded(false);

      const response = await api.get("/mixing-plans/generate");
      const body = response.data;

      if (body?.status !== "success" || !Array.isArray(body.data)) {
        throw new Error("Invalid plan response.");
      }

      setRows(
        body.data.map((row) => ({
          ...row,
          included: true,
          editedQuantity: String(row.quantity),
        })),
      );
      setLoaded(true);
    });
  }

  function openDialog() {
    setOpen(true);
    generate();
  }

  function closeDialog() {
    if (lock.current) return;
    setOpen(false);
    setPreview(null);
  }

  function editRow(sourceHU, patch) {
    setPreview(null);
    setError("");
    setRows((previous) =>
      previous.map((row) =>
        row.sourceHU === sourceHU ? { ...row, ...patch } : row,
      ),
    );
  }

  function checkPlan() {
    return run(async () => {
      setPreview(null);

      const moves = rows
        .filter((row) => row.included)
        .map((row) => {
          const raw = row.editedQuantity.trim();
          const quantity = Number(raw);

          if (
            !/^\d+$/.test(raw) ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > row.available
          ) {
            throw new Error(
              `For HU ${row.sourceHU}, enter 1–${row.available} pieces or untick the row.`,
            );
          }

          return {
            sourceHU: row.sourceHU,
            destinationHU: row.destinationHU,
            contentId: row.contentId,
            quantity,
          };
        });

      if (!moves.length) throw new Error("Select at least one move.");

      const response = await api.post("/mixing-plans/preview", { moves });
      const body = response.data;

      if (
        body?.status !== "success" ||
        !Array.isArray(body.data) ||
        body.data.length !== moves.length ||
        !Number.isFinite(Date.parse(body.generatedAt))
      ) {
        throw new Error("The server returned an incomplete preview.");
      }

      setPreview(body);
    });
  }

  return (
    <>
      <Button variant="contained" onClick={openDialog}>
        Generate mixing plan
      </Button>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullWidth
        maxWidth="xl"
        aria-labelledby="mix-plan-title"
      >
        <DialogTitle id="mix-plan-title">
          Generate and preview mixing plan
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            {busy && <LinearProgress aria-label="Checking stock" />}
            {error && <Alert severity="error">{error}</Alert>}

            {loaded && rows.length === 0 && (
              <Alert severity="info">
                No compatible one-line moves can currently bring a destination
                into the target range.
              </Alert>
            )}

            {rows.length > 0 && (
              <>
                <Typography variant="body2">
                  Use the suggested pieces, edit a quantity, or untick a move.
                  Preview checks the selected moves against current stock.
                </Typography>

                <div className="mix-plan-scroll">
                  <table className="mix-plan-table">
                    <thead>
                      <tr>
                        <th>Use</th>
                        <th>Take from HU / desk</th>
                        <th>PO</th>
                        <th>SKU</th>
                        <th>Available</th>
                        <th>Suggested</th>
                        <th>Move pieces</th>
                        <th>Put into HU / desk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.sourceHU}>
                          <td>
                            <Checkbox
                              size="small"
                              checked={row.included}
                              disabled={busy}
                              inputProps={{
                                "aria-label": `Include HU ${row.sourceHU}`,
                              }}
                              onChange={(event) =>
                                editRow(row.sourceHU, {
                                  included: event.target.checked,
                                })
                              }
                            />
                          </td>
                          <td>
                            <span className="mix-plan-hu">{row.sourceHU}</span>
                            <br />
                            {row.sourceDesk || "—"}
                          </td>
                          <td>{row.po}</td>
                          <td>{row.sku}</td>
                          <td>{row.available}</td>
                          <td>{row.quantity}</td>
                          <td>
                            <TextField
                              size="small"
                              value={row.editedQuantity}
                              disabled={busy || !row.included}
                              sx={{ width: 90 }}
                              slotProps={{
                                htmlInput: {
                                  inputMode: "numeric",
                                  "aria-label": `Pieces to move from ${row.sourceHU}`,
                                },
                              }}
                              onChange={(event) =>
                                editRow(row.sourceHU, {
                                  editedQuantity: event.target.value,
                                })
                              }
                            />
                          </td>
                          <td>
                            <span className="mix-plan-hu">
                              {row.destinationHU}
                            </span>
                            <br />
                            {row.destinationDesk || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {preview && (
              <div className="mix-plan-scroll">
                <PlanSheet preview={preview} />
              </div>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ flexWrap: "wrap" }}>
          <Button onClick={closeDialog} disabled={busy}>
            Close
          </Button>
          <Button onClick={generate} disabled={busy}>
            Reset from stock
          </Button>
          <Button
            variant="outlined"
            onClick={checkPlan}
            disabled={busy || !rows.some((row) => row.included)}
          >
            Preview selected moves
          </Button>
          <Button
            variant="contained"
            onClick={() => window.print()}
            disabled={busy || !preview}
          >
            Print instructions
          </Button>
        </DialogActions>
      </Dialog>

      {open &&
        preview &&
        createPortal(
          <div className="mix-plan-print">
            <PlanSheet preview={preview} />
          </div>,
          document.body,
        )}
    </>
  );
}
