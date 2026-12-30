import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

const dialogTitles = {
  create: "Create user",
  reset: "Reset password",
  disable: "Disable user",
  enable: "Enable user",
  promote: "Give Admin role",
  demote: "Remove Admin role",
};

function roleLabel(user) {
  if (user.isMainAdmin) return "Main Admin";
  return user.role === "ADMIN" ? "Admin" : "User";
}

export default function UserManagement() {
  const [viewer, setViewer] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [pageError, setPageError] = useState("");
  const [success, setSuccess] = useState("");

  const [dialog, setDialog] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const config = {
      signal: controller.signal,
      withCredentials: true,
    };

    async function load() {
      setLoading(true);
      setPageError("");
      setViewer(null);
      setUsers([]);

      try {
        const session = await api.get("/auth/session", config);
        if (controller.signal.aborted) return;

        const currentUser = session.data?.user;
        if (!currentUser?.id) {
          throw new Error("The session response did not include a user.");
        }

        setViewer(currentUser);
        if (currentUser.role !== "ADMIN") return;

        const { data } = await api.get("/users", config);
        if (controller.signal.aborted) return;

        if (!Array.isArray(data?.users)) {
          throw new Error("The server returned an invalid user list.");
        }

        setUsers(data.users);
      } catch (err) {
        if (!controller.signal.aborted) {
          setPageError(
            err.response?.data?.message ||
              err.message ||
              "Could not load users.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [revision]);

  function openDialog(kind, user = null) {
    setDialog({ kind, user });
    setUsername("");
    setPassword("");
    setFormError("");
    setSuccess("");
  }

  function clearDialog() {
    setDialog(null);
    setUsername("");
    setPassword("");
    setFormError("");
  }

  function closeDialog() {
    if (!savingRef.current) clearDialog();
  }

  async function submit(event) {
    event.preventDefault();
    if (!dialog || savingRef.current) return;

    const { kind, user } = dialog;
    const name = username.trim();

    if (kind === "create" && !/^[A-Za-z0-9._-]{3,50}$/.test(name)) {
      setFormError(
        "Use 3–50 letters, numbers, dots, underscores or hyphens for the username.",
      );
      return;
    }

    if (kind === "create" || kind === "reset") {
      if (
        !password.trim() ||
        password.length < 12 ||
        new TextEncoder().encode(password).length > 72
      ) {
        setFormError(
          "Use a password of at least 12 characters and at most 72 UTF-8 bytes.",
        );
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setFormError("");

    const config = { withCredentials: true };

    try {
      let message;

      switch (kind) {
        case "create":
          await api.post("/users", { username: name, password }, config);
          message = `Created ${name} with the User role.`;
          break;

        case "reset":
          await api.post(
            `/users/${user.id}/reset-password`,
            { password },
            config,
          );
          message = `Password reset for ${user.username}.`;
          break;

        case "enable":
        case "disable": {
          const isActive = kind === "enable";
          await api.patch(`/users/${user.id}/status`, { isActive }, config);
          message = `${user.username} is now ${isActive ? "enabled" : "disabled"}.`;
          break;
        }

        case "promote":
        case "demote": {
          const role = kind === "promote" ? "ADMIN" : "USER";
          await api.patch(`/users/${user.id}/role`, { role }, config);
          message = `${user.username} now has the ${role === "ADMIN" ? "Admin" : "User"} role.`;
          break;
        }

        default:
          throw new Error("Unknown user management action.");
      }

      clearDialog();
      setSuccess(message);
      setRevision((value) => value + 1);
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Could not save the account change.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const kind = dialog?.kind;
  const target = dialog?.user;
  const needsPassword = kind === "create" || kind === "reset";
  const isAdmin = viewer?.role === "ADMIN";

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
          User management
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Button
            variant="outlined"
            disabled={loading || saving}
            onClick={() => setRevision((value) => value + 1)}
          >
            Refresh
          </Button>

          {isAdmin && (
            <Button
              variant="contained"
              disabled={loading || saving}
              onClick={() => openDialog("create")}
            >
              Create user
            </Button>
          )}
        </Box>
      </Box>

      {loading && <LinearProgress aria-label="Loading users" />}
      {pageError && <Alert severity="error">{pageError}</Alert>}

      {success && (
        <Alert severity="success" onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      {!loading && viewer && !isAdmin && (
        <Alert severity="info">Admin access is required to manage users.</Alert>
      )}

      {!loading && !pageError && isAdmin && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="IBMS user accounts">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {users.map((user) => {
                const isSelf = String(user.id) === String(viewer.id);
                const canManage =
                  !isSelf &&
                  !user.isMainAdmin &&
                  (viewer.isMainAdmin || user.role === "USER");

                return (
                  <TableRow key={user.id} hover>
                    <TableCell component="th" scope="row">
                      {user.username}
                      {isSelf ? " (you)" : ""}
                    </TableCell>

                    <TableCell>{roleLabel(user)}</TableCell>
                    <TableCell>
                      {user.isActive ? "Enabled" : "Disabled"}
                    </TableCell>

                    <TableCell>
                      {canManage ? (
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 1,
                            py: 0.25,
                          }}
                        >
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => openDialog("reset", user)}
                          >
                            Reset password
                          </Button>

                          <Button
                            size="small"
                            variant="outlined"
                            color={user.isActive ? "error" : "primary"}
                            onClick={() =>
                              openDialog(
                                user.isActive ? "disable" : "enable",
                                user,
                              )
                            }
                          >
                            {user.isActive ? "Disable" : "Enable"}
                          </Button>

                          {viewer.isMainAdmin && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() =>
                                openDialog(
                                  user.role === "ADMIN" ? "demote" : "promote",
                                  user,
                                )
                              }
                            >
                              {user.role === "ADMIN"
                                ? "Remove Admin role"
                                : "Give Admin role"}
                            </Button>
                          )}
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          {isSelf
                            ? "Your account"
                            : user.isMainAdmin
                              ? "Protected account"
                              : "Main Admin only"}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog
        open={Boolean(dialog)}
        onClose={closeDialog}
        fullWidth
        maxWidth="xs"
        aria-labelledby="manage-user-title"
      >
        <Box component="form" onSubmit={submit}>
          <DialogTitle id="manage-user-title">
            {dialogTitles[kind] || "Manage user"}
          </DialogTitle>

          <DialogContent dividers>
            <Stack spacing={2}>
              {formError && <Alert severity="error">{formError}</Alert>}

              {target && (
                <Typography variant="body2">
                  Account · <strong>{target.username}</strong>
                </Typography>
              )}

              {kind === "create" && (
                <TextField
                  autoFocus
                  required
                  label="Username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="off"
                  disabled={saving}
                  inputProps={{ maxLength: 50 }}
                  helperText="New accounts start with the User role."
                />
              )}

              {needsPassword && (
                <TextField
                  autoFocus={kind === "reset"}
                  required
                  type="password"
                  label={kind === "reset" ? "New password" : "Password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={saving}
                  helperText="At least 12 characters."
                />
              )}

              {kind === "reset" && (
                <Typography variant="body2">
                  This signs the user out of all sessions. Give them the new
                  password through your department’s private channel.
                </Typography>
              )}

              {kind === "disable" && (
                <Typography variant="body2">
                  This signs the user out and blocks login until an Admin
                  enables the account again.
                </Typography>
              )}

              {kind === "enable" && (
                <Typography variant="body2">
                  This allows the user to log in again with their current
                  password.
                </Typography>
              )}

              {kind === "promote" && (
                <Typography variant="body2">
                  This user will be able to create, enable and disable User
                  accounts and reset their passwords. They must sign in again.
                </Typography>
              )}

              {kind === "demote" && (
                <Typography variant="body2">
                  This removes user management access. They can sign in again
                  and use the operational pages with the User role.
                </Typography>
              )}
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button onClick={closeDialog} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={
                kind === "disable" || kind === "demote" ? "error" : "primary"
              }
              disabled={saving}
            >
              {saving ? "Saving…" : dialogTitles[kind] || "Save"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  );
}
