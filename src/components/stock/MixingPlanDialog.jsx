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
  const saved = preview.planStatus === "SAVED";

  return (
    <section className="mix-plan-sheet">
      <h2>Omegaline IBMS · Mixing instructions</h2>

      <p>
        <strong>
          {preview.planStatus === "COMPLETED"
            ? "Completed · already packed"
            : saved
              ? "Saved plan"
              : "Preview"}
        </strong>
        {" · "}Plan ID: {preview.planId}
      </p>

      <p>
        Previewed {dateFormat.format(new Date(preview.generatedAt))}
        {preview.savedAt && (
          <>
            {" · "}Saved {dateFormat.format(new Date(preview.savedAt))}
          </>
        )}{" "}
        (Sri Lanka)
        {" · "}
        {preview.data.length} moves
        {" · "}
        {total} pieces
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
            <tr key={index}>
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
  const [lookupId, setLookupId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const lock = useRef(false);
  const isSaved = ["SAVED", "COMPLETED"].includes(preview?.planStatus);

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
      const response = await api.get("/mixing-plans/generate");
      const body = response.data;

      if (body?.status !== "success" || !Array.isArray(body.data)) {
        throw new Error("Invalid plan response.");
      }

      setPreview(null);
      setRows(
        body.data.map((row, moveIndex) => ({
          moveIndex,
          ...row,
          included: true,
          editedQuantity: String(row.quantity),
        })),
      );
      setLoaded(true);
    });
  }

  function openDialog() {
    setRows([]);
    setPreview(null);
    setLoaded(false);
    setOpen(true);
    generate();
  }

  function closeDialog() {
    if (lock.current) return;

    setOpen(false);
    setPreview(null);
  }

  function editRow(moveIndex, patch) {
    setPreview(null);
    setError("");

    setRows((previous) =>
      previous.map((row) =>
        row.moveIndex === moveIndex ? { ...row, ...patch } : row,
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

      if (!moves.length) {
        throw new Error("Select at least one move.");
      }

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

      if (!body.planId || !body.previewTicket) {
        throw new Error(
          "The preview is missing its Plan ID or save ticket. Check the updated backend preview route and restart the backend.",
        );
      }

      setPreview(body);
    });
  }

  function showSavedPlan(saved, expectedId) {
    if (
      saved?.status !== "success" ||
      !["SAVED", "COMPLETED"].includes(saved.planStatus) ||
      String(saved.planId).toLowerCase() !== expectedId.toLowerCase() ||
      !Array.isArray(saved.data) ||
      !saved.data.length ||
      !Number.isFinite(Date.parse(saved.generatedAt)) ||
      !Number.isFinite(Date.parse(saved.savedAt))
    ) {
      throw new Error(
        "The server did not return the expected saved sheet. Check it using Open saved plan.",
      );
    }

    setPreview(saved);
    setLookupId(saved.planId);
    setRows([]);
    setLoaded(false);
  }

  function saveReviewedPlan() {
    return run(async () => {
      if (!preview?.previewTicket) {
        throw new Error("Preview the selected moves before saving.");
      }

      // Keep the ID available for lookup even if the save response times out.
      setLookupId(preview.planId);

      const response = await api.post("/mixing-plans/save", {
        previewTicket: preview.previewTicket,
      });

      showSavedPlan(response.data, preview.planId);
    });
  }

  function reopenSavedPlan() {
    return run(async () => {
      const id = lookupId.trim();

      if (!id) {
        throw new Error("Paste or type the Plan ID first.");
      }

      const response = await api.get(
        `/mixing-plans/saved/${encodeURIComponent(id)}`,
      );

      showSavedPlan(response.data, id);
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
        <DialogTitle id="mix-plan-title">Mixing plan</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              alignItems={{ sm: "center" }}
            >
              <TextField
                fullWidth
                size="small"
                label="Open by Plan ID"
                placeholder="Paste the Plan ID from a saved sheet"
                value={lookupId}
                disabled={busy}
                onChange={(event) => setLookupId(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    reopenSavedPlan();
                  }
                }}
              />

              <Button
                variant="outlined"
                disabled={busy || !lookupId.trim()}
                onClick={reopenSavedPlan}
                sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
              >
                Open saved plan
              </Button>
            </Stack>

            {busy && <LinearProgress aria-label="Loading mixing plan" />}

            {error && <Alert severity="error">{error}</Alert>}

            {isSaved && (
              <Alert severity="success">
                {preview.planStatus === "COMPLETED"
                  ? "Completed plan"
                  : "Saved plan"}{" "}
                · {preview.planId}
              </Alert>
            )}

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
                  Preview the selected moves before saving.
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
                        <tr key={row.moveIndex}>
                          <td>
                            <Checkbox
                              size="small"
                              checked={row.included}
                              disabled={busy}
                              slotProps={{
                                input: {
                                  "aria-label": `Include HU ${row.sourceHU}`,
                                },
                              }}
                              onChange={(event) =>
                                editRow(row.moveIndex, {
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
                                editRow(row.moveIndex, {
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
            Generate from current stock
          </Button>

          {rows.length > 0 && (
            <Button
              variant="outlined"
              onClick={checkPlan}
              disabled={busy || !rows.some((row) => row.included)}
            >
              Preview selected moves
            </Button>
          )}

          {preview?.previewTicket && !isSaved && (
            <Button
              variant="contained"
              onClick={saveReviewedPlan}
              disabled={busy}
            >
              Save plan
            </Button>
          )}

          {isSaved && (
            <Button
              variant="contained"
              onClick={() => window.print()}
              disabled={busy}
            >
              Print / Reprint saved sheet
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {open &&
        isSaved &&
        createPortal(
          <div className="mix-plan-print">
            <PlanSheet preview={preview} />
          </div>,
          document.body,
        )}
    </>
  );
}
