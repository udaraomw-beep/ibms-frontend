import { useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";

import { revalidateReviewHU } from "../../services/huRevalidation.service.js";

export default function ReviewHUAction({ record, onActivated }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const requestInFlight = useRef(false);

  if (record.status !== "PENDING_REVIEW") return null;

  const hu = record.handling_unit_id;

  async function handleRevalidate(event) {
    event.stopPropagation();

    if (requestInFlight.current) return;

    requestInFlight.current = true;
    setBusy(true);

    try {
      const result = await revalidateReviewHU(hu);

      if (result.activated === true) {
        onActivated();
        return;
      }

      setFeedback({
        title: "HU remains in Review",
        messages: result.warnings?.length
          ? result.warnings
          : ["Check the source data and try again."],
      });
    } catch (error) {
      setFeedback({
        title: "Revalidation could not be completed",
        messages: [error.message || "Refresh the stock sheet and try again."],
      });
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="small"
        variant="outlined"
        disabled={busy}
        aria-label={`Revalidate HU ${hu}`}
        onClick={handleRevalidate}
        sx={{
          ml: 0.75,
          minWidth: 0,
          px: 0.75,
          py: 0.25,
          fontSize: 11,
          lineHeight: 1.5,
          textTransform: "none",
        }}
      >
        {busy ? "Checking…" : "Revalidate"}
      </Button>

      <Dialog
        open={Boolean(feedback)}
        onClose={() => setFeedback(null)}
        onClick={(event) => event.stopPropagation()}
        fullWidth
        maxWidth="xs"
        aria-label={feedback?.title}
      >
        <DialogTitle>{feedback?.title}</DialogTitle>

        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
            HU {hu}
          </Typography>

          <ul style={{ margin: 0, paddingLeft: 22 }}>
            {feedback?.messages.map((message, index) => (
              <li key={`${index}-${message}`}>
                <Typography variant="body2">{message}</Typography>
              </li>
            ))}
          </ul>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setFeedback(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
