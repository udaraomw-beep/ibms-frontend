import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import api from "../services/api.js";

function readUser(data) {
  const user = data?.user;

  if (!user?.id || !["ADMIN", "USER"].includes(user.role)) {
    throw new Error("The server returned an invalid login response.");
  }

  return user;
}

export default function Login({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [message, setMessage] = useState("");

  const clearSession = useCallback(() => {
    setUser(null);
    setPassword("");
    setMessage("");
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkSession() {
      setChecking(true);
      setCheckError("");

      try {
        const { data } = await api.get("/auth/session", {
          signal: controller.signal,
          withCredentials: true,
        });

        if (!controller.signal.aborted) {
          setUser(data?.user ? readUser(data) : null);
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        setUser(null);

        if (error.response?.status !== 401) {
          setCheckError(
            error.response?.data?.message ||
              "Could not check your session. Check the backend connection and retry.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }

    checkSession();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!user) return;

    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          clearSession();
          setMessage("Your session has ended. Please sign in again.");
        }
        return Promise.reject(error);
      },
    );

    return () => api.interceptors.response.eject(interceptor);
  }, [user, clearSession]);

  async function handleLogin(event) {
    event.preventDefault();
    if (signingIn || !username.trim() || !password) return;

    setSigningIn(true);
    setMessage("");

    try {
      const { data } = await api.post(
        "/auth/login",
        { username: username.trim(), password },
        { withCredentials: true },
      );

      setUser(readUser(data));
      setPassword("");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Could not sign in. Check your connection and try again.",
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    try {
      await api.post("/auth/logout", {}, { withCredentials: true });
    } catch (error) {
      // An expired session is already signed out.
      if (error.response?.status !== 401) throw error;
    }
    clearSession();
  }

  if (user) {
    return children({ currentUser: user, onLogout: handleLogout });
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        bgcolor: "#F2F7FA",
        p: 2,
        boxSizing: "border-box",
      }}
    >
      <Paper
        variant="outlined"
        sx={{ width: "100%", maxWidth: 400, p: 3, boxSizing: "border-box" }}
      >
        <Typography
          variant="overline"
          sx={{ color: "#173B59", fontWeight: 700 }}
        >
          OMEGALINE | IBMS
        </Typography>

        {checking ? (
          <Stack direction="row" alignItems="center" spacing={2} sx={{ mt: 2 }}>
            <CircularProgress size={22} />
            <Typography role="status">Checking your session…</Typography>
          </Stack>
        ) : checkError ? (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <Alert severity="error">{checkError}</Alert>
            <Button variant="outlined" onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </Button>
          </Stack>
        ) : (
          <Stack component="form" onSubmit={handleLogin} spacing={2}>
            <Typography component="h1" variant="h5">
              Sign in
            </Typography>

            {message && <Alert severity="warning">{message}</Alert>}

            <TextField
              autoFocus
              required
              fullWidth
              label="Username"
              name="username"
              autoComplete="username"
              value={username}
              disabled={signingIn}
              onChange={(event) => setUsername(event.target.value)}
            />

            <TextField
              required
              fullWidth
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              disabled={signingIn}
              onChange={(event) => setPassword(event.target.value)}
            />

            <Button
              type="submit"
              variant="contained"
              disabled={signingIn || !username.trim() || !password}
            >
              {signingIn ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
