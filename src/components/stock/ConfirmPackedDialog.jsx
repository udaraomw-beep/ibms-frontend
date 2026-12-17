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
  Typography,
} from "@mui/material";

import api from "../../services/api.js";

export default function ConfirmPackedDialog({ onCompleted }) {
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState([]);
  const [selectedId, setSelectedId] = useState("");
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
    setOpen(true);
    showPlans();
  }

  function closeDialog() {
    if (!lock.current) setOpen(false);
  }

  function showPlans() {
    return run(async () => {
      setPlan(null);
      setChecked(false);
      setSelectedId("");
      setPlans([]);

      const response = await api.get("/mixing-plans/saved");

      if (!Array.isArray(response.data?.data)) {
        throw new Error("Could not read saved plans.");
      }

      setPlans(response.data.data);
    });
  }

  function loadPlan(value) {
    return run(async () => {
      setChecked(false);
      setPlan(null);
      setSelectedId(value);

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

  function deletePlan(item) {
    if (lock.current) return;

    const confirmed = window.confirm(
      [
        "Delete this unpacked mixing plan?",
        "",
        `Plan ID: ${item.planId}`,
        `${item.moves} moves · ${item.pieces} pieces`,
        "",
        "This permanently removes the saved packing instructions.",
      ].join("\n"),
    );

    if (!confirmed) return;

    return run(async () => {
      const response = await api.delete(
        `/mixing-plans/saved/${encodeURIComponent(item.planId)}`,
      );

      const result = response.data;

      if (
        result?.status !== "success" ||
        String(result.planId).toLowerCase() !== item.planId.toLowerCase()
      ) {
        throw new Error(
          "Could not verify the deletion. Click Refresh list to check the plan.",
        );
      }

      setPlans((previous) =>
        previous.filter((saved) => saved.planId !== item.planId),
      );

      if (selectedId === item.planId) {
        setSelectedId("");
      }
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
        setChecked(false);
        setPlan(null);

        throw new Error(
          `${err.response?.data?.message || err.message} Reopen the plan to check its status.`,
        );
      }
    });
  }

  return (
    <>
      <Button variant="contained" size="small" onClick={openDialog}>
        Saved plans
      </Button>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullWidth
        maxWidth="md"
        aria-labelledby="confirm-packed-title"
      >
        <DialogTitle id="confirm-packed-title">
          {plan
            ? "Review packing instructions"
            : "Saved plans awaiting packing"}
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            {!plan && !busy && (
              <Stack spacing={1}>
                {plans.map((item) => (
                  <Stack
                    key={item.planId}
                    direction={{ xs: "column", sm: "row" }}
                    sx={{
                      justifyContent: "space-between",
                      alignItems: { xs: "flex-start", sm: "center" },
                      gap: 1,
                      py: 1,
                      borderBottom: 1,
                      borderColor: "divider",
                    }}
                  >
                    <div>
                      <Typography fontWeight={700}>
                        {new Date(item.savedAt).toLocaleString("en-GB", {
                          timeZone: "Asia/Colombo",
                        })}{" "}
                        (Sri Lanka)
                      </Typography>

                      <Typography variant="body2">
                        {item.moves} moves · {item.pieces} pieces
                      </Typography>

                      <Typography variant="caption">
                        Plan ID: {item.planId}
                      </Typography>
                    </div>

                    <Stack
                      direction="row"
                      sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
                    >
                      <Button
                        size="small"
                        disabled={busy}
                        onClick={() => loadPlan(item.planId)}
                      >
                        Review plan
                      </Button>

                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={busy}
                        onClick={() => deletePlan(item)}
                      >
                        Delete plan
                      </Button>
                    </Stack>
                  </Stack>
                ))}

                {!plans.length && !error && (
                  <Typography>
                    No saved plans are waiting for packing.
                  </Typography>
                )}

                {error && selectedId && (
                  <Button onClick={() => loadPlan(selectedId)}>
                    Reopen selected plan
                  </Button>
                )}
              </Stack>
            )}

            {busy && <LinearProgress aria-label="Processing plan request" />}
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
                      {plan.data.map((row, index) => (
                        <TableRow key={index}>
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
          <Button disabled={busy} onClick={showPlans}>
            {plan ? "Back to saved plans" : "Refresh list"}
          </Button>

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
