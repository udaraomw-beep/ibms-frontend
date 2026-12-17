import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";

import { validateDeskLocation } from "../../services/location.service.js";

export default function DeskLocationDialog({ open, onSuccess, onCancel }) {
  const [qrValue, setQrValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const timerRef = useRef(null);
  const submittingRef = useRef(false);
  const requestVersion = useRef(0);

  useEffect(() => {
    if (open) {
      setQrValue("");
      setError("");
      setLoading(false);
    }

    return () => {
      clearTimeout(timerRef.current);
      requestVersion.current += 1;
      submittingRef.current = false;
    };
  }, [open]);

  useEffect(() => {
    if (open && !loading) {
      inputRef.current?.focus();
    }
  }, [open, loading]);

  async function validate(value) {
    clearTimeout(timerRef.current);

    const deskCode = value.trim();
    if (!deskCode || submittingRef.current) return;

    submittingRef.current = true;
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");

    try {
      const location = await validateDeskLocation(deskCode);

      if (version !== requestVersion.current) return;

      if (!location?.qrValue) {
        throw new Error("Desk configuration has changed. Reopen HU-In.");
      }

      onSuccess(location);
    } catch (err) {
      if (version !== requestVersion.current) return;

      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not validate this desk location.",
      );
    } finally {
      if (version === requestVersion.current) {
        submittingRef.current = false;
        setLoading(false);
      }
    }
  }

  function handleChange(event) {
    const value = event.target.value;

    clearTimeout(timerRef.current);
    setQrValue(value);
    setError("");

    // The seeded desk stickers use DESK-01, DESK-02, and DESK-03.
    if (/^DESK-\d{2}$/i.test(value.trim())) {
      timerRef.current = setTimeout(() => {
        void validate(value);
      }, 350);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void validate(qrValue);
  }

  function handleClose() {
    if (submittingRef.current) return;
    clearTimeout(timerRef.current);
    onCancel();
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      disableEscapeKeyDown={loading}
      disableRestoreFocus
      fullWidth
      maxWidth="xs"
    >
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle sx={{ textAlign: "center", fontWeight: 700 }}>
          Scan Desk Location
        </DialogTitle>

        <DialogContent>
          <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
            <QrCodeScannerIcon sx={{ fontSize: 95, color: "primary.main" }} />
          </Box>

          <Typography align="center" color="text.secondary" sx={{ mb: 2 }}>
            Scan your desk sticker or type the desk code.
          </Typography>

          <TextField
            autoFocus
            fullWidth
            inputRef={inputRef}
            label="Desk Location"
            placeholder="DESK-01"
            value={qrValue}
            disabled={loading}
            autoComplete="off"
            onChange={handleChange}
          />

          {loading && (
            <Box
              role="status"
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 1,
                mt: 2,
              }}
            >
              <CircularProgress size={20} />
              <Typography variant="body2">Checking desk…</Typography>
            </Box>
          )}

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button type="button" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading || !qrValue.trim()}
          >
            Use desk
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
