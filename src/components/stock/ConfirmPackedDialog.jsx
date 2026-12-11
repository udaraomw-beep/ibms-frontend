import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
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

export default function ConfirmPackedDialog({ onCompleted }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [plan, setPlan] = useState(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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

  function openDialog() {
    setId("");
    setPlan(null);
    setChecked(false);
    setError("");
    setOpen(true);
  }

  function closeDialog() {
    if (!lock.current) setOpen(false);
  }

  function loadPlan() {
    return run(async () => {
      setChecked(false);
      setPlan(null);

      const value = id.trim();
      if (!value) throw new Error("Enter the Plan ID from the printed sheet.");

      const response = await api.get(
        `/mixing-plans/saved/${encodeURIComponent(value)}`,
      );

      const saved = response.data;
      if (
        saved?.status !== "success" ||
        String(saved.planId).toLowerCase() !== value.toLowerCase() ||
        !["SAVED", "COMPLETED"].includes(saved.planStatus) ||
        !Array.isArray(saved.data) ||
        !saved.data.length
      ) {
        throw new Error("The server returned an invalid plan.");
      }

      setPlan(saved);
      if (saved.planStatus === "COMPLETED") onCompleted();
    });
  }

  function finishPacking() {
    return run(async () => {
      if (!checked || plan?.planStatus !== "SAVED") return;

      const planId = plan.planId;

      try {
        const response = await api.post(
          `/mixing-plans/saved/${encodeURIComponent(planId)}/confirm-packed`,
        );

        const result = response.data;
        if (
          result?.status !== "success" ||
          result.planStatus !== "COMPLETED" ||
          String(result.planId).toLowerCase() !== planId.toLowerCase()
        ) {
          throw new Error("The server did not confirm the plan status.");
        }

        setPlan((previous) => ({
          ...previous,
          planStatus: "COMPLETED",
          completedAt: result.completedAt,
        }));
        setChecked(false);
        onCompleted();
      } catch (err) {
        // Keep the same ID visible for a status lookup after any failure.
        setChecked(false);
        setPlan(null);
        throw new Error(
          `${err.response?.data?.message || err.message} Open this Plan ID again to check its status.`,
        );
      }
    });
  }

  return (
    <>
      <Button variant="contained" size="small" onClick={openDialog}>
        Confirm packed
      </Button>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullWidth
        maxWidth="md"
        aria-labelledby="confirm-packed-title"
      >
        <DialogTitle id="confirm-packed-title">Confirm packed plan</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <TextField
                autoFocus
                fullWidth
                size="small"
                label="Plan ID from printed sheet"
                value={id}
                disabled={busy}
                onChange={(event) => {
                  setId(event.target.value);
                  setPlan(null);
                  setChecked(false);
                  setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    loadPlan();
                  }
                }}
              />

              <Button
                variant="outlined"
                onClick={loadPlan}
                disabled={busy || !id.trim()}
                sx={{ whiteSpace: "nowrap" }}
              >
                Open plan
              </Button>
            </Stack>

            {busy && <LinearProgress aria-label="Checking plan" />}
            {error && <Alert severity="error">{error}</Alert>}

            {plan && (
              <>
                <Typography variant="body2">Plan ID: {plan.planId}</Typography>

                {plan.planStatus === "COMPLETED" && (
                  <Alert severity="success">
                    Completed. The stock movements for this plan have been
                    recorded.
                  </Alert>
                )}

                <TableContainer>
                  <Table size="small" aria-label="Packing instructions">
                    <TableHead>
                      <TableRow>
                        <TableCell>Take from HU</TableCell>
                        <TableCell>SKU</TableCell>
                        <TableCell align="right">Pieces</TableCell>
                        <TableCell>Put into HU</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {plan.data.map((row) => (
                        <TableRow key={row.sourceHU}>
                          <TableCell>{row.sourceHU}</TableCell>
                          <TableCell>{row.sku}</TableCell>
                          <TableCell align="right">{row.quantity}</TableCell>
                          <TableCell>{row.destinationHU}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                {plan.planStatus === "SAVED" && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={checked}
                        disabled={busy}
                        onChange={(event) => setChecked(event.target.checked)}
                      />
                    }
                    label="I have packed every move shown above."
                  />
                )}
              </>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button disabled={busy} onClick={closeDialog}>
            Close
          </Button>
          {plan?.planStatus === "SAVED" && (
            <Button
              variant="contained"
              disabled={busy || !checked}
              onClick={finishPacking}
            >
              Confirm packed
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
