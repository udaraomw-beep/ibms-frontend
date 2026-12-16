import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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

import api from "../services/api.js";

export default function SentCartonContents({ hu, batchId }) {
  const [open, setOpen] = useState(false);
  const [carton, setCarton] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();

    async function load() {
      setCarton(null);
      setError("");

      try {
        const response = await api.get("/hu-out/sent-carton-contents", {
          params: { hu, batchId },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const body = response.data;

        if (
          body?.status !== "success" ||
          body.data?.cartonHU !== hu ||
          !Array.isArray(body.data?.lines)
        ) {
          throw new Error("The server returned incomplete carton details.");
        }

        setCarton(body.data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load the carton contents.",
          );
        }
      }
    }

    load();
    return () => controller.abort();
  }, [open, hu, batchId]);

  function showContents() {
    setCarton(null);
    setError("");
    setOpen(true);
  }

  return (
    <>
      <Button
        size="small"
        onClick={showContents}
        aria-label={`View contents of carton ${hu}`}
        sx={{
          p: 0,
          minWidth: 0,
          font: "inherit",
          textDecoration: "underline",
        }}
      >
        {hu}
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Sent carton contents</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2">
              <strong>Carton HU</strong> {hu}
              <br />
              <strong>Batch ID</strong> {batchId}
            </Typography>

            {!carton && !error && (
              <LinearProgress aria-label="Loading carton contents" />
            )}

            {error && <Alert severity="error">{error}</Alert>}

            {carton && (
              <>
                <Typography variant="subtitle2">
                  {carton.pieces} pieces sent in this carton
                </Typography>

                {carton.lines.length === 0 ? (
                  <Alert severity="info">
                    No contents breakdown was saved for this send.
                  </Alert>
                ) : (
                  <TableContainer>
                    <Table size="small" aria-label="Contents at send time">
                      <TableHead>
                        <TableRow>
                          <TableCell>Original HU</TableCell>
                          <TableCell>PO number</TableCell>
                          <TableCell>SKU</TableCell>
                          <TableCell align="right">
                            Pieces in this carton
                          </TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {carton.lines.map((line) => (
                          <TableRow key={line.originHU}>
                            <TableCell>{line.originHU}</TableCell>
                            <TableCell>{line.po || "—"}</TableCell>
                            <TableCell>{line.sku || "—"}</TableCell>
                            <TableCell align="right">{line.pieces}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
