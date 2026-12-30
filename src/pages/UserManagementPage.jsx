import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";
import UserManagement from "./UserManagement.jsx";

const PAGE_SIZE = 25;

const sriLankaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const wholeNumbers = new Intl.NumberFormat("en-GB");

const actionLabels = {
  MAIN_ADMIN_CREATED: "Created Main Admin account",
  LOGIN: "Signed in",
  LOGOUT: "Signed out",
  USER_CREATED: "Created user",
  USER_DISABLED: "Disabled user",
  USER_ENABLED: "Enabled user",
  PASSWORD_RESET: "Reset password",
  ADMIN_GRANTED: "Granted Admin role",
  ADMIN_REMOVED: "Removed Admin role",
  STOCK_SENT: "Sent stock",
  HU_IN_REGISTERED: "Registered HUs",
  HU_OUT_QUEUED: "Queued carton for HU-Out",
  HU_OUT_RETURNED: "Returned carton from HU-Out",
  MANUAL_MIX: "Manual mix",
  PLAN_CONFIRMED: "Confirmed mixing plan",
};

const detailStyle = {
  mt: 0.5,
  "& > summary": {
    width: "fit-content",
    cursor: "pointer",
    color: "primary.main",
    fontSize: "0.875rem",
    fontWeight: 600,
    py: 0.25,
  },
};

const huStyle = {
  fontFamily: "monospace",
  overflowWrap: "anywhere",
};

function formatTime(value) {
  if (!value) return "—";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : sriLankaTime.format(date);
}

function formatCount(value) {
  const digits = String(value ?? "").trim();
  if (!/^\d+$/.test(digits)) return "—";

  return wholeNumbers.format(BigInt(digits));
}

function actorLabel(row) {
  if (row.actorUsername) return row.actorUsername;
  if (row.actorId != null) return `User ID ${row.actorId}`;
  if (row.actionCode === "MAIN_ADMIN_CREATED") return "System setup";
  return "No actor recorded";
}

function targetLabel(row) {
  if (row.targetUsername) return row.targetUsername;
  if (row.targetId != null) return `User ID ${row.targetId}`;
  return "—";
}

function ConfirmedPlanAction({ row }) {
  const moves = Array.isArray(row.planMoves) ? row.planMoves : [];

  return (
    <Box sx={{ py: 0.5, overflowWrap: "anywhere" }}>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        Confirmed mixing plan
      </Typography>

      <Typography component="div" variant="body2" sx={{ mt: 0.25 }}>
        Plan ID · {row.confirmedPlanId || "—"}
      </Typography>

      {moves.length === 0 ? (
        <Typography component="div" variant="body2" color="text.secondary">
          No move details available for this confirmation.
        </Typography>
      ) : (
        <Box component="details" sx={detailStyle}>
          <summary>View moves ({formatCount(moves.length)})</summary>

          <TableContainer sx={{ mt: 0.5, maxHeight: 300 }}>
            <Table
              size="small"
              stickyHeader
              aria-label={`Confirmed moves for plan ${row.confirmedPlanId}`}
              sx={{
                "& th, & td": { px: 1, py: 0.5 },
                "& th": { whiteSpace: "nowrap" },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell>Move</TableCell>
                  <TableCell>Source HU</TableCell>
                  <TableCell>Destination HU</TableCell>
                  <TableCell align="right">Pieces moved</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {moves.map((move) => (
                  <TableRow key={move.transactionId}>
                    <TableCell>{formatCount(move.moveNumber)}</TableCell>
                    <TableCell sx={huStyle}>{move.sourceHU || "—"}</TableCell>
                    <TableCell sx={huStyle}>
                      {move.destinationHU || "—"}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatCount(move.piecesMoved)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}
    </Box>
  );
}

function HUOutQueueAction({ row }) {
  return (
    <Box sx={{ py: 0.5, overflowWrap: "anywhere" }}>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        {actionLabels[row.actionCode]}
      </Typography>

      <Typography component="div" variant="body2" sx={{ mt: 0.25 }}>
        Carton HU ·{" "}
        <Box component="span" sx={huStyle}>
          {row.huOutCartonHU || "—"}
        </Box>
      </Typography>

      <Typography component="div" variant="body2" sx={{ mt: 0.25 }}>
        Batch ID · {row.huOutQueueBatchId || "—"}
      </Typography>

      <Typography
        component="div"
        variant="body2"
        color="text.secondary"
        sx={{ mt: 0.25 }}
      >
        HU-Out desk · {row.huOutDeskName || "Not recorded"}
      </Typography>
    </Box>
  );
}

function HUInRegistrationAction({ row }) {
  const hus = Array.isArray(row.registeredHUs) ? row.registeredHUs : [];
  const desks = Array.isArray(row.deskLocations) ? row.deskLocations : [];
  const count = row.registeredHUCount ?? row.registeredHUs?.length;

  return (
    <Box sx={{ py: 0.5, overflowWrap: "anywhere" }}>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        Registered HUs
      </Typography>

      <Typography component="div" variant="body2" sx={{ mt: 0.25 }}>
        Batch ID · {row.huInRegistrationBatchId || "—"}
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          columnGap: 2,
          rowGap: 0.25,
          mt: 0.25,
          color: "text.secondary",
        }}
      >
        <Typography component="span" variant="body2">
          {desks.length > 1 ? "Desks" : "Desk"} · {desks.join(", ") || "—"}
        </Typography>

        <Typography
          component="span"
          variant="body2"
          sx={{ fontVariantNumeric: "tabular-nums" }}
        >
          Successful HUs · {formatCount(count)}
        </Typography>
      </Box>

      {hus.length > 0 && (
        <Box component="details" sx={detailStyle}>
          <summary>View HUs ({formatCount(hus.length)})</summary>

          <Box
            component="ul"
            aria-label={`Successful HUs in batch ${row.huInRegistrationBatchId}`}
            sx={{
              listStyle: "none",
              m: 0,
              mt: 0.5,
              p: 0,
              maxHeight: 300,
              overflowY: "auto",
              borderLeft: 2,
              borderColor: "divider",
              pl: 1.5,
            }}
          >
            {hus.map((item) => (
              <Box
                component="li"
                key={item.hu}
                sx={{
                  py: 0.5,
                  "& + li": { borderTop: 1, borderColor: "divider" },
                }}
              >
                <Typography component="div" variant="body2" sx={huStyle}>
                  {item.hu}
                </Typography>

                <Typography
                  component="div"
                  variant="caption"
                  color="text.secondary"
                >
                  {item.deskLocation || "Desk not recorded"}
                  {" · "}
                  {formatTime(item.registeredAt)}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}

function ActivityAction({ row }) {
  if (row.actionCode === "PLAN_CONFIRMED") {
    return <ConfirmedPlanAction row={row} />;
  }

  if (row.actionCode === "MANUAL_MIX") {
    return (
      <Box sx={{ py: 0.5, overflowWrap: "anywhere" }}>
        <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
          Manual mix
        </Typography>

        <Typography component="div" variant="body2">
          Source HU ·{" "}
          <Box component="span" sx={huStyle}>
            {row.mixSourceHU ?? "—"}
          </Box>
        </Typography>

        <Typography component="div" variant="body2">
          Destination HU ·{" "}
          <Box component="span" sx={huStyle}>
            {row.mixDestinationHU ?? "—"}
          </Box>
        </Typography>

        <Typography component="div" variant="body2" color="text.secondary">
          Pieces moved · {formatCount(row.mixPiecesMoved)}
        </Typography>
      </Box>
    );
  }

  if (
    row.actionCode === "HU_OUT_QUEUED" ||
    row.actionCode === "HU_OUT_RETURNED"
  ) {
    return <HUOutQueueAction row={row} />;
  }

  if (row.actionCode === "HU_IN_REGISTERED") {
    return <HUInRegistrationAction row={row} />;
  }

  if (row.actionCode !== "STOCK_SENT") {
    return actionLabels[row.actionCode] ?? row.actionCode;
  }

  return (
    <Box sx={{ py: 0.5 }}>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        Sent stock
      </Typography>

      <Typography
        component="div"
        variant="body2"
        sx={{ mt: 0.25, overflowWrap: "anywhere" }}
      >
        Batch ID · {row.sentBatchId || "—"}
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          columnGap: 2,
          rowGap: 0.25,
          mt: 0.25,
          color: "text.secondary",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <Typography component="span" variant="body2">
          Cartons · {formatCount(row.sentCartons)}
        </Typography>

        <Typography component="span" variant="body2">
          Pieces · {formatCount(row.sentPieces)}
        </Typography>
      </Box>
    </Box>
  );
}

function ActivityTable({ userId, username }) {
  const [cursors, setCursors] = useState([null]);
  const [nextCursor, setNextCursor] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const page = cursors.length;
  const cursor = cursors[page - 1];

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setRows([]);
      setNextCursor(null);

      try {
        const params = { userId, limit: PAGE_SIZE };
        if (cursor !== null) params.before = cursor;

        const { data } = await api.get("/users/activity", {
          params,
          signal: controller.signal,
          withCredentials: true,
        });

        if (controller.signal.aborted) return;

        if (data?.status !== "success" || !Array.isArray(data.activities)) {
          throw new Error("The server returned an invalid activity list.");
        }

        setRows(data.activities);
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load activity history.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [userId, cursor, retry]);

  if (loading) {
    return <LinearProgress aria-label={`Loading activity for ${username}`} />;
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  return (
    <Paper variant="outlined">
      <TableContainer>
        <Table size="small" aria-label={`Activity history for ${username}`}>
          <TableHead>
            <TableRow>
              <TableCell>Date and time (Sri Lanka)</TableCell>
              <TableCell>Performed by</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Affected account</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                  No activity found for {username} on this page.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  hover
                  sx={{ "& > td": { verticalAlign: "top" } }}
                >
                  <TableCell
                    sx={{
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatTime(row.occurredAt)}
                  </TableCell>
                  <TableCell>{actorLabel(row)}</TableCell>
                  <TableCell>
                    <ActivityAction row={row} />
                  </TableCell>
                  <TableCell>{targetLabel(row)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          flexWrap: "wrap",
          gap: 1,
          px: 2,
          py: 1,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Page {page}
        </Typography>

        <Button
          size="small"
          disabled={page === 1}
          onClick={() => setCursors((previous) => previous.slice(0, -1))}
        >
          Previous
        </Button>

        <Button
          size="small"
          disabled={!nextCursor}
          onClick={() => setCursors((previous) => [...previous, nextCursor])}
        >
          Next
        </Button>
      </Box>
    </Paper>
  );
}

function ActivityHistory() {
  const [users, setUsers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAccounts() {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get("/users", {
          signal: controller.signal,
          withCredentials: true,
        });

        if (controller.signal.aborted) return;

        if (!Array.isArray(data?.users)) {
          throw new Error("The server returned an invalid account list.");
        }

        setUsers(data.users);
        setSelectedId((previous) =>
          data.users.some((user) => String(user.id) === previous)
            ? previous
            : "",
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load the account list.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAccounts();
    return () => controller.abort();
  }, [revision]);

  const selectedUser = users.find((user) => String(user.id) === selectedId);

  function refresh() {
    setLoading(true);
    setRevision((value) => value + 1);
  }

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Typography variant="h5" component="h1">
          Activity history
        </Typography>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
            width: { xs: "100%", sm: "auto" },
          }}
        >
          <TextField
            select
            size="small"
            label="Select account"
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            disabled={loading || Boolean(error) || users.length === 0}
            sx={{ minWidth: 180, flexGrow: 1 }}
          >
            <MenuItem value="">Select an account</MenuItem>
            {users.map((user) => (
              <MenuItem key={user.id} value={String(user.id)}>
                {user.username}
                {user.isActive ? "" : " (disabled)"}
              </MenuItem>
            ))}
          </TextField>

          <Button variant="outlined" disabled={loading} onClick={refresh}>
            Refresh
          </Button>
        </Box>
      </Box>

      {loading && <LinearProgress aria-label="Loading accounts" />}
      {error && <Alert severity="error">{error}</Alert>}

      {!loading && !error && !selectedUser && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {users.length
              ? "Select an account to view its activity."
              : "No accounts are available."}
          </Typography>
        </Paper>
      )}

      {!loading && !error && selectedUser && (
        <ActivityTable
          key={`${selectedId}/${revision}`}
          userId={selectedId}
          username={selectedUser.username}
        />
      )}
    </Stack>
  );
}

export default function UserManagementPage() {
  const [tab, setTab] = useState("accounts");

  return (
    <Stack spacing={2}>
      <Tabs
        value={tab}
        onChange={(_, value) => setTab(value)}
        aria-label="User management sections"
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Tab
          id="accounts-tab"
          aria-controls="accounts-panel"
          label="Accounts"
          value="accounts"
        />
        <Tab
          id="activity-tab"
          aria-controls="activity-panel"
          label="Activity history"
          value="activity"
        />
      </Tabs>

      {tab === "accounts" ? (
        <Box id="accounts-panel" role="tabpanel" aria-labelledby="accounts-tab">
          <UserManagement />
        </Box>
      ) : (
        <Box id="activity-panel" role="tabpanel" aria-labelledby="activity-tab">
          <ActivityHistory />
        </Box>
      )}
    </Stack>
  );
}
