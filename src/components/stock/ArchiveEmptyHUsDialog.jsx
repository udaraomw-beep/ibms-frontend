import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";

import api from "../../services/api.js";

const archivePath = "/stock/archive-empty-hus";

// The parent mounts this dialog when the operator clicks Archive selected.
// Capture that selection once so preview and confirmation use the same HUs.
export default function ArchiveEmptyHUsDialog({
  selectedHUs,
  onClose,
  onArchived,
}) {
  const [huNumbers] = useState(() => [...new Set(selectedHUs)]);
  const [phase, setPhase] = useState("previewing");
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function previewSelection() {
      try {
        const response = await api.post(
          archivePath,
          { huNumbers, mode: "preview" },
          { signal: controller.signal },
        );

        if (controller.signal.aborted) return;

        const data = response.data?.data;
        const previewRows = data?.rows;

        if (
          data?.mode !== "preview" ||
          !Array.isArray(previewRows) ||
          previewRows.length !== huNumbers.length
        ) {
          throw new Error("The server returned an incomplete preview.");
        }

        setRows(previewRows);

        const eligibleHUs = new Set(
          previewRows
            .filter((row) => row.result === "ELIGIBLE")
            .map((row) => row.hu_number),
        );

        if (
          huNumbers.length > 0 &&
          huNumbers.every((hu) => eligibleHUs.has(hu))
        ) {
          setPhase("ready");
        } else {
          setPhase("blocked");
          setMessage(
            "Some selected HUs cannot be archived. Close this window and update your selection.",
          );
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        setPhase("error");
        setMessage(
          error.response?.data?.message ||
            error.message ||
            "Could not preview the selected HUs.",
        );
      }
    }

    previewSelection();
    return () => controller.abort();
  }, [huNumbers]);

  function handleClose() {
    if (!submitting.current) onClose();
  }

  async function handleConfirm() {
    if (phase !== "ready" || submitting.current) return;

    submitting.current = true;
    setPhase("archiving");
    setMessage("");

    let archivedCount;

    try {
      const response = await api.post(archivePath, {
        huNumbers,
        mode: "archive",
      });

      const data = response.data?.data;

      if (data?.mode !== "archive" || data.archived !== huNumbers.length) {
        throw new Error("Unexpected archive response.");
      }

      archivedCount = data.archived;
    } catch (error) {
      submitting.current = false;

      if (error.response?.status === 409) {
        setRows(error.response.data?.data?.rows || []);
        setPhase("blocked");
        setMessage(
          "The selection changed after preview. The batch was cancelled. Review the reasons below.",
        );
      } else {
        setRows([]);
        setPhase("error");
        setMessage(
          "Could not confirm the archive result. Close this window and refresh the stock sheet before trying again.",
        );
      }

      return;
    }

    // The parent closes the dialog, clears the selection, and refreshes stock.
    onArchived(archivedCount);
  }

  const count = huNumbers.length;
  const label = count === 1 ? "HU" : "HUs";
  const resultByHU = new Map(rows.map((row) => [row.hu_number, row]));

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={handleClose}
      aria-labelledby="archive-empty-hus-title"
    >
      <DialogTitle id="archive-empty-hus-title">
        Archive {count} empty {label}?
      </DialogTitle>

      <DialogContent dividers>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Archiving removes the selected cartons from active stock and keeps
          their HU records for sticker lookups and history.
        </Typography>

        {phase === "previewing" && (
          <Typography role="status" variant="body2">
            Checking the selected HUs…
          </Typography>
        )}

        {message && (
          <Alert
            severity={phase === "blocked" ? "warning" : "error"}
            sx={{ mb: 1 }}
          >
            {message}
          </Alert>
        )}

        <Box
          component="ul"
          sx={{ m: 0, pl: 2.5, maxHeight: 280, overflowY: "auto" }}
        >
          {huNumbers.map((hu) => {
            const row = resultByHU.get(hu);

            return (
              <Box component="li" key={hu} sx={{ py: 0.5 }}>
                <Typography
                  component="span"
                  variant="body2"
                  sx={{ fontFamily: "monospace" }}
                >
                  {hu}
                </Typography>

                {row?.reason && (
                  <Typography variant="body2" color="error.main">
                    {row.reason}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={phase === "archiving"}>
          {phase === "blocked" || phase === "error" ? "Close" : "Cancel"}
        </Button>

        <Button
          variant="contained"
          color="warning"
          onClick={handleConfirm}
          disabled={phase !== "ready"}
        >
          {phase === "archiving" ? "Archiving…" : "Confirm archive"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
