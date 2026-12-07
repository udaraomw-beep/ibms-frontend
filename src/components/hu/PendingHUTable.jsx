
import {
  Paper,
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  Stack,
  Alert,
} from "@mui/material";

import DeleteOutlineIcon from "@mui/icons-material/Delete";
import SaveIcon from "@mui/icons-material/Save";

function getStatusColor(status) {
  switch (status) {
    case "WAITING":
      return "warning";

    case "NOT_PROCESSED":
      return "default";

    case "UNCONFIRMED":
      return "warning";

    case "ALREADY_REGISTERED":
    case "FAILED":
      return "error";

    default:
      return "default";
  }
}

export default function PendingHUTable({
  records,
  busy,
  onRemove,
  onClear,
  onRegister,
  onResolveUnconfirmed,
}) {
  const hasUnconfirmed = records.some(
    (record) =>
      record.status === "UNCONFIRMED"
  );

  return (
    <Paper sx={{ overflow: "hidden", mt: 3 }}>
      <Box sx={{ p: 3 }}>
        <Typography variant="h6">
          Scanned HU List
        </Typography>

        <Typography
          variant="body2"
          color="text.secondary"
        >
          Review the scanned HUs before
          registration.
        </Typography>

        {hasUnconfirmed && (
          <Alert
            severity="warning"
            sx={{ mt: 2 }}
          >
            Some registration results are uncertain.
            Verify them in stock and history before
            retrying or removing them.
          </Alert>
        )}
      </Box>

      <TableContainer
        sx={{ maxHeight: 400 }}
      >
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {[
                "No.",
                "HU Number",
                "Status",
                "Message",
                "Action",
              ].map((header) => (
                <TableCell
                  key={header}
                  sx={{
                    backgroundColor: "#173B59",
                    color: "#FFFFFF",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                  }}
                >
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {records.map((record, index) => (
              <TableRow
                key={record.hu}
                hover
              >
                <TableCell>
                  {index + 1}
                </TableCell>

                <TableCell
                  sx={{
                    fontFamily: "monospace",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                  }}
                >
                  {record.hu}
                </TableCell>

                <TableCell>
                  <Chip
                    size="small"
                    color={getStatusColor(
                      record.status
                    )}
                    label={record.status.replaceAll(
                      "_",
                      " "
                    )}
                  />
                </TableCell>

                <TableCell>
                  <Typography variant="body2">
                    {record.message || "—"}
                  </Typography>
                </TableCell>

                <TableCell>
                  {record.status ===
                  "UNCONFIRMED" ? (
                    <Button
                      size="small"
                      disabled={busy}
                      onClick={() =>
                        onResolveUnconfirmed(
                          record.hu
                        )
                      }
                    >
                      Verified — Retry
                    </Button>
                  ) : null}

                  <IconButton
                    color="error"
                    size="small"
                    aria-label="Remove HU"
                    title="Remove HU"
                    disabled={busy}
                    onClick={() =>
                      onRemove(record.hu)
                    }
                  >
                    <DeleteOutlineIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}

            {records.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  align="center"
                  sx={{ py: 5 }}
                >
                  No HUs waiting for registration.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack
        direction={{
          xs: "column",
          sm: "row",
        }}
        justifyContent="space-between"
        alignItems={{
          xs: "stretch",
          sm: "center",
        }}
        spacing={2}
        sx={{ p: 3 }}
      >
        <Typography
          variant="body2"
          fontWeight={600}
        >
          Total pending: {records.length}
        </Typography>

        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            color="error"
            disabled={
              busy ||
              records.length === 0 ||
              hasUnconfirmed
            }
            onClick={onClear}
          >
            Clear List
          </Button>

          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={
              busy ||
              records.length === 0 ||
              hasUnconfirmed
            }
            onClick={onRegister}
          >
            Register All HUs ({records.length})
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
