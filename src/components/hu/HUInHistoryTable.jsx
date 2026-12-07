
import {
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  LinearProgress,
  Box,
} from "@mui/material";

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
  });
}

export default function HUInHistoryTable({
  records,
  loading,
  total,
  page,
  limit,
  onPageChange,
  onLimitChange,
  showDesk,
}) {
  const headers = [
    "No.",
    "Registered Date & Time",
    "HU Number",
    ...(showDesk ? ["Desk Location"] : []),
    "Brand",
    "SKU",
    "QTY",
    "FULL",
  ];

  return (
    <Paper sx={{ overflow: "hidden" }}>
      <Box sx={{ p: 3 }}>
        <Typography variant="h6">
          HU-In Registration History
        </Typography>

        <Typography
          variant="body2"
          color="text.secondary"
        >
          Previously registered handling units
        </Typography>
      </Box>

      {loading && <LinearProgress />}

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow
              sx={{
                backgroundColor: "#173B59",
              }}
            >
              {headers.map((header) => (
                <TableCell
                  key={header}
                  sx={{
                    color: "#FFFFFF",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    py: 1.5,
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
                key={record.id}
                hover
              >
                <TableCell>
                  {(page - 1) * limit + index + 1}
                </TableCell>

                <TableCell
                  sx={{ whiteSpace: "nowrap" }}
                >
                  {formatDate(record.registered_at)}
                </TableCell>

                <TableCell
                  sx={{
                    whiteSpace: "nowrap",
                    fontFamily: "monospace",
                    fontWeight: 600,
                  }}
                >
                  {record.handling_unit_id}
                </TableCell>

                {showDesk && (
                  <TableCell>
                    {record.desk_location_name || "—"}
                  </TableCell>
                )}

                <TableCell>
                  {record.brand || "Unknown"}
                </TableCell>

                <TableCell
                  sx={{ whiteSpace: "nowrap" }}
                >
                  {record.sku || "—"}
                </TableCell>

                <TableCell>
                  {record.quantity}
                </TableCell>

                <TableCell>
                  {record.full_quantity}
                </TableCell>
              </TableRow>
            ))}

            {!loading && records.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={headers.length}
                  align="center"
                  sx={{ py: 4 }}
                >
                  No HU registration records found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={page - 1}
        rowsPerPage={limit}
        rowsPerPageOptions={[10, 25, 50, 100]}
        onPageChange={(event, newPage) =>
          onPageChange(newPage + 1)
        }
        onRowsPerPageChange={(event) =>
          onLimitChange(Number(event.target.value))
        }
      />
    </Paper>
  );
}
