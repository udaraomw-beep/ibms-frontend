
import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
  Button,
  Box,
  Alert,
  CircularProgress,
} from "@mui/material";

import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";

import {
  validateDeskLocation,
} from "../../services/location.service.js";

export default function DeskLocationDialog({
  open,
  onSuccess,
  onCancel,
}) {
  const [qrValue, setQrValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (open) {
      setQrValue("");
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (open && !loading) {
      inputRef.current?.focus();
    }
  }, [open, loading]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting.current) return;

    const value = qrValue.trim();

    if (!value) return;

    submitting.current = true;

    setLoading(true);
    setError("");

    try {
      const location =
        await validateDeskLocation(value);

      if (!location?.qrValue) {
        throw new Error(
          "Desk configuration has changed. Reopen HU-In."
        );
      }

      // Automatically close popup
      // and activate HU scanning
      onSuccess(location);

    } catch (error) {
      setError(
        error.response?.data?.message ||
        error.message ||
        "Invalid desk location."
      );

      setQrValue("");

    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  function handleClose() {
    if (!submitting.current) {
      onCancel();
    }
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
      <Box
        component="form"
        onSubmit={handleSubmit}
      >
        <DialogTitle
          sx={{
            textAlign: "center",
            fontWeight: 700,
          }}
        >
          Scan Desk Location
        </DialogTitle>

        <DialogContent>
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              my: 3,
            }}
          >
            <QrCodeScannerIcon
              sx={{
                fontSize: 95,
                color: "primary.main",
              }}
            />
          </Box>

          <Typography
            align="center"
            color="text.secondary"
            sx={{ mb: 3 }}
          >
            Scan the QR sticker attached
            to your desk.
          </Typography>

          <TextField
            autoFocus
            inputRef={inputRef}
            fullWidth
            label="Desk Location"
            placeholder="Waiting for QR scan..."
            value={qrValue}
            disabled={loading}
            autoComplete="off"
            onChange={(event) => {
              setQrValue(event.target.value);
              setError("");
            }}
          />

          <Button
            type="submit"
            sx={{ display: "none" }}
          >
            Validate
          </Button>

          <Typography
            variant="body2"
            align="center"
            color="text.secondary"
            sx={{ mt: 2 }}
          >
            HU-In will open automatically
            after successful validation.
          </Typography>

          {loading && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                mt: 3,
              }}
            >
              <CircularProgress size={22} />

              <Typography>
                Validating location...
              </Typography>
            </Box>
          )}

          {error && (
            <Alert
              severity="error"
              sx={{ mt: 2 }}
            >
              {error}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
