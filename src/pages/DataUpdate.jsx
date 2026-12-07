
import { useState, useEffect, useRef } from "react";

import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Alert,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
} from "@mui/material";

import SyncIcon from "@mui/icons-material/Sync";
import RefreshIcon from "@mui/icons-material/Refresh";
import DescriptionIcon from "@mui/icons-material/Description";

import {
  getSyncStatus,
  syncAllFiles,
  syncSingleFile,
} from "../services/sync.service";

const sourceDescriptions = {
  bmb: "Material, batch, GSP and TPP",
  cos: "Production order information",
  sto: "Stock transfer orders",
  mes: "HU and quantity information",
  mesb: "Brand identification",
};

function formatDate(value) {
  if (!value) return "Not imported";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
  });
}

export default function DataUpdate() {
  const [sources, setSources] = useState([]);
  const [initialLoading, setInitialLoading] =
    useState(true);

  const [working, setWorking] = useState(false);
  const [serverSyncing, setServerSyncing] =
    useState(false);

  const [message, setMessage] = useState(null);

  const requestRunning = useRef(false);
  const mounted = useRef(false);

  async function loadStatus() {
    try {
      const result = await getSyncStatus();

      if (!mounted.current) return;

      setSources(result.sources || []);
      setServerSyncing(Boolean(result.syncing));
    } catch (error) {
      if (!mounted.current) return;

      setMessage({
        type: "error",
        text: "Unable to retrieve source status.",
      });
    } finally {
      if (mounted.current) {
        setInitialLoading(false);
      }
    }
  }

  useEffect(() => {
    mounted.current = true;

    async function pollStatus() {
      if (requestRunning.current) return;

      await loadStatus();
    }

    pollStatus();

    const timer = setInterval(pollStatus, 10000);

    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, []);

  async function handleSync(source = "all") {
    if (requestRunning.current || serverSyncing) {
      return;
    }

    requestRunning.current = true;

    setWorking(true);
    setMessage(null);

    try {
      const result =
        source === "all"
          ? await syncAllFiles()
          : await syncSingleFile(source);

      setMessage({
        type: "success",
        text: `${result.totalImported.toLocaleString()} records synchronized successfully.`,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error.response?.status === 409
            ? "Another synchronization is running. Please retry."
            : error.response?.data?.message ||
              "Synchronization failed. Check the backend terminal.",
      });
    } finally {
      requestRunning.current = false;

      await loadStatus();

      if (mounted.current) {
        setWorking(false);
      }
    }
  }

  const totalRecords = sources.reduce(
    (total, item) =>
      total + Number(item.record_count || 0),
    0
  );

  const busy = working || serverSyncing;

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Data Update
      </Typography>

      <Typography
        color="text.secondary"
        sx={{ mb: 3 }}
      >
        Manage and synchronize the five SAP and MES
        source files.
      </Typography>

      {/* Summary cards */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(3, 1fr)",
          },
          gap: 2,
          mb: 3,
        }}
      >
        <Paper sx={{ p: 3 }}>
          <Typography color="text.secondary">
            Data Sources
          </Typography>

          <Typography variant="h4">
            {sources.length}
          </Typography>
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography color="text.secondary">
            Imported Records
          </Typography>

          <Typography
            variant="h4"
            color="success.main"
          >
            {totalRecords.toLocaleString()}
          </Typography>
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography
            color="text.secondary"
            sx={{ mb: 1 }}
          >
            Synchronization Status
          </Typography>

          <Chip
            label={
              initialLoading
                ? "Checking"
                : busy
                  ? "Synchronizing"
                  : "Idle"
            }
            color={busy ? "warning" : "default"}
          />
        </Paper>
      </Box>

      {/* Action buttons */}
      <Stack
        direction="row"
        spacing={2}
        flexWrap="wrap"
        useFlexGap
        sx={{ mb: 3 }}
      >
        <Button
          variant="contained"
          startIcon={<SyncIcon />}
          disabled={busy || initialLoading}
          onClick={() => handleSync("all")}
        >
          Synchronize All Files
        </Button>

        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          disabled={working || initialLoading}
          onClick={loadStatus}
        >
          Refresh Status
        </Button>
      </Stack>

      {message && (
        <Alert
          severity={message.type}
          onClose={() => setMessage(null)}
          sx={{ mb: 2 }}
        >
          {message.text}
        </Alert>
      )}

      {(busy || initialLoading) && (
        <LinearProgress sx={{ mb: 2 }} />
      )}

      {/* Source table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow
              sx={{ backgroundColor: "#173B59" }}
            >
              {[
                "Source File",
                "Description",
                "Records",
                "Last Imported",
                "Status",
                "Action",
              ].map((heading) => (
                <TableCell
                  key={heading}
                  sx={{
                    color: "#FFFFFF",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                  }}
                >
                  {heading}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {sources.map((source) => (
              <TableRow
                key={source.source}
                hover
              >
                <TableCell>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <DescriptionIcon color="success" />

                    <Typography fontWeight={600}>
                      {source.fileName}
                    </Typography>
                  </Stack>
                </TableCell>

                <TableCell>
                  {sourceDescriptions[source.source] ||
                    "Source information"}
                </TableCell>

                <TableCell>
                  {Number(
                    source.record_count || 0
                  ).toLocaleString()}
                </TableCell>

                <TableCell>
                  {formatDate(source.last_imported_at)}
                </TableCell>

                <TableCell>
                  <Chip
                    size="small"
                    label={
                      source.last_imported_at
                        ? "Imported"
                        : "Pending"
                    }
                    color={
                      source.last_imported_at
                        ? "success"
                        : "warning"
                    }
                  />
                </TableCell>

                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<SyncIcon />}
                    disabled={busy || initialLoading}
                    onClick={() =>
                      handleSync(source.source)
                    }
                  >
                    Sync
                  </Button>
                </TableCell>
              </TableRow>
            ))}

            {!initialLoading && sources.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  align="center"
                >
                  No source information available.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Alert severity="info" sx={{ mt: 3 }}>
        Save updated Excel files in the configured
        source folder. Automatic synchronization
        runs when enabled on the backend. You can
        also synchronize all files or a single file
        manually.
      </Alert>
    </Box>
  );
}
