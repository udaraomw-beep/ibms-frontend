
import {
  useState,
  useRef,
  useEffect,
} from "react";

import {
  Paper,
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  InputAdornment,
} from "@mui/material";

import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";

export default function HUScanner({
  enabled,
  onScan,
  pendingCount,
  maxBatchSize,
  focusVersion = 0,
}) {
  const [hu, setHu] = useState("");
  const [error, setError] = useState("");

  const inputRef = useRef(null);

  // Automatically focus scanner
  useEffect(() => {
    if (enabled) {
      inputRef.current?.focus();
    }
  }, [enabled, focusVersion]);

  function handleSubmit(event) {
    event.preventDefault();

    if (!enabled) return;

    const value = hu.trim();

    if (!/^\d{20}$/.test(value)) {
      setError(
        "Invalid HU. Expected a 20-digit HU number."
      );

      setHu("");
      inputRef.current?.focus();
      return;
    }

    if (pendingCount >= maxBatchSize) {
      setError(
        `Maximum batch size is ${maxBatchSize} HUs.`
      );

      setHu("");
      return;
    }

    // Add HU to temporary list
    // No backend request here
    const result = onScan(value);

    if (!result.success) {
      setError(result.message);
    } else {
      setError("");
    }

    // Prepare for next barcode
    setHu("");
    inputRef.current?.focus();
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Typography
        variant="h6"
        gutterBottom
      >
        Scan HU Barcodes
      </Typography>

      <Typography
        color="text.secondary"
        sx={{ mb: 2 }}
      >
        Scan multiple HUs and register
        them together when finished.
      </Typography>

      <Box
        component="form"
        onSubmit={handleSubmit}
        sx={{
          display: "flex",
          flexDirection: {
            xs: "column",
            sm: "row",
          },
          gap: 2,
        }}
      >
        <TextField
          fullWidth
          inputRef={inputRef}
          label="HU Number"
          placeholder="Waiting for next HU scan..."
          value={hu}
          disabled={
            !enabled ||
            pendingCount >= maxBatchSize
          }
          autoComplete="off"
          onChange={(event) => {
            setHu(event.target.value);
            setError("");
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <QrCodeScannerIcon />
              </InputAdornment>
            ),
          }}
        />

        <Button
          variant="contained"
          type="submit"
          disabled={
            !enabled ||
            !hu.trim() ||
            pendingCount >= maxBatchSize
          }
          sx={{ minWidth: 130 }}
        >
          Add to List
        </Button>
      </Box>

      {error && (
        <Alert
          severity="error"
          sx={{ mt: 2 }}
        >
          {error}
        </Alert>
      )}

      {pendingCount >= maxBatchSize ? (
        <Alert
          severity="warning"
          sx={{ mt: 2 }}
        >
          Batch limit reached.
          Register the current list before
          scanning more HUs.
        </Alert>
      ) : (
        <Typography
          variant="body2"
          color={
            enabled
              ? "success.main"
              : "text.secondary"
          }
          sx={{ mt: 2 }}
        >
          {enabled
            ? "Ready for continuous scanning."
            : "Scanner temporarily disabled."}
        </Typography>
      )}
    </Paper>
  );
}
