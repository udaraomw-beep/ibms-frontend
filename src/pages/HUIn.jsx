
import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  Chip,
  Alert,
  CircularProgress,
  LinearProgress,
} from "@mui/material";

import LocationOnIcon from "@mui/icons-material/LocationOn";
import LogoutIcon from "@mui/icons-material/Logout";
import RefreshIcon from "@mui/icons-material/Refresh";
import InventoryIcon from "@mui/icons-material/Inventory";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";

import DeskLocationDialog from "../components/hu/DeskLocationDialog.jsx";

import HUScanner from "../components/hu/HUScanner.jsx";

import PendingHUTable from "../components/hu/PendingHUTable.jsx";

import BulkRegistrationDialog from "../components/hu/BulkRegistrationDialog.jsx";

import HUInHistoryTable from "../components/hu/HUInHistoryTable.jsx";

import {
  getFeatures,
} from "../services/config.service.js";

import {
  registerBulkHUs,
  getHUInHistory,
} from "../services/huIn.service.js";

export default function HUIn() {
  const navigate = useNavigate();

  // =====================================
  // FEATURE CONFIGURATION
  // =====================================

  const [features, setFeatures] = useState(null);

  const [initialLoading, setInitialLoading] =
    useState(true);

  const [configError, setConfigError] =
    useState("");

  // =====================================
  // DESK LOCATION
  // =====================================

  const [desk, setDesk] = useState(null);

  const [deskDialogOpen, setDeskDialogOpen] =
    useState(false);

  // =====================================
  // TEMPORARY SCANNING LIST
  // =====================================

  const [pendingHUs, setPendingHUs] =
    useState([]);

  const pendingRef = useRef([]);

  const registeredRef = useRef(new Set());

  const [focusVersion, setFocusVersion] =
    useState(0);

  // =====================================
  // BULK REGISTRATION
  // =====================================

  const [working, setWorking] = useState(false);

  const registrationLock = useRef(false);

  const [confirmOpen, setConfirmOpen] =
    useState(false);

  const [message, setMessage] = useState(null);

  const [batchResult, setBatchResult] =
    useState(null);

  const [sessionRegistered, setSessionRegistered] =
    useState(0);

  const [sessionActive, setSessionActive] =
    useState(0);

  const [sessionReview, setSessionReview] =
    useState(0);

  // =====================================
  // HISTORY
  // =====================================

  const [history, setHistory] = useState([]);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  const [historyVersion, setHistoryVersion] =
    useState(0);

  const historyRequest = useRef(0);

  const maxBatchSize =
    features?.huInMaxBatchSize || 500;

  // =====================================
  // 1. LOAD FEATURE CONFIGURATION
  // =====================================

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const result = await getFeatures();

        if (
          typeof result?.deskLocation !== "boolean" ||
          !Number.isSafeInteger(
            result.huInMaxBatchSize
          ) ||
          result.huInMaxBatchSize < 1
        ) {
          throw new Error(
            "Invalid HU-In configuration."
          );
        }

        if (cancelled) return;

        setFeatures(result);

        if (result.deskLocation) {
          setDeskDialogOpen(true);
        }

      } catch (error) {
        if (cancelled) return;

        setConfigError(
          error.response?.data?.message ||
          error.message ||
          "Unable to load HU-In configuration."
        );

      } finally {
        if (!cancelled) {
          setInitialLoading(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  // =====================================
  // 2. LOAD HU-IN HISTORY
  // =====================================

  const loadHistory = useCallback(async () => {
    const requestId = ++historyRequest.current;

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const result = await getHUInHistory(
        page,
        limit
      );

      if (
        requestId !== historyRequest.current
      ) {
        return;
      }

      setHistory(
        Array.isArray(result.data)
          ? result.data
          : []
      );

      setTotal(
        Number(result.pagination?.total || 0)
      );

    } catch (error) {
      if (
        requestId !== historyRequest.current
      ) {
        return;
      }

      setHistoryError(
        "Unable to retrieve registration history."
      );

    } finally {
      if (
        requestId === historyRequest.current
      ) {
        setHistoryLoading(false);
      }
    }
  }, [page, limit]);

  useEffect(() => {
    if (!features) return;

    loadHistory();

    return () => {
      historyRequest.current++;
    };
  }, [
    features,
    loadHistory,
    historyVersion,
  ]);

  // =====================================
  // 3. WARN BEFORE REFRESH OR TAB CLOSE
  // =====================================

  useEffect(() => {
    if (!pendingHUs.length && !working) {
      return;
    }

    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [pendingHUs.length, working]);

  // =====================================
  // 4. SYNCHRONOUS PENDING LIST UPDATE
  // =====================================

  function updatePending(nextRecords) {
    pendingRef.current = nextRecords;
    setPendingHUs(nextRecords);
  }

  function focusScanner() {
    setFocusVersion(
      (previous) => previous + 1
    );
  }

  // =====================================
  // 5. DESK LOCATION CONTROLS
  // =====================================

  function handleDeskSuccess(location) {
    setDesk(location);
    setDeskDialogOpen(false);
    setMessage(null);

    focusScanner();
  }

  function handleDeskCancel() {
    setDeskDialogOpen(false);

    if (!desk) {
      navigate("/");
    } else {
      focusScanner();
    }
  }

  function handleChangeDesk() {
    if (registrationLock.current) return;

    if (pendingRef.current.length > 0) {
      setMessage({
        type: "warning",
        text: "Register or clear pending HUs before changing the desk.",
      });

      return;
    }

    setDeskDialogOpen(true);
  }

  // =====================================
  // 6. ADD SCANNED HU TO TEMPORARY LIST
  // =====================================

  function handleScan(hu) {
    if (
      registrationLock.current ||
      confirmOpen ||
      deskDialogOpen ||
      !features ||
      (features.deskLocation && !desk)
    ) {
      return {
        success: false,
        message: "Scanner is not ready.",
      };
    }

    const current = pendingRef.current;

    if (current.length >= maxBatchSize) {
      return {
        success: false,
        message:
          `Maximum batch size is ${maxBatchSize}.`,
      };
    }

    if (current.some(
      (record) => record.hu === hu
    )) {
      return {
        success: false,
        message:
          "This HU is already in the scanning list.",
      };
    }

    if (registeredRef.current.has(hu)) {
      return {
        success: false,
        message:
          "This HU is already known to be registered.",
      };
    }

    updatePending([
      ...current,
      {
        hu,
        status: "WAITING",
        message: "",
      },
    ]);

    return {
      success: true,
    };
  }

  // =====================================
  // 7. REMOVE / CLEAR TEMPORARY LIST
  // =====================================

  function handleRemove(hu) {
    if (registrationLock.current) return;

    const record = pendingRef.current.find(
      (item) => item.hu === hu
    );

    if (!record) return;

    if (record.status === "UNCONFIRMED") {
      const confirmed = window.confirm(
        "This HU may already be saved. " +
        "Have you verified its registration " +
        "before removing it from the list?"
      );

      if (!confirmed) return;
    }

    updatePending(
      pendingRef.current.filter(
        (item) => item.hu !== hu
      )
    );

    focusScanner();
  }

  function handleClear() {
    if (registrationLock.current) return;

    if (pendingRef.current.some(
      (record) =>
        record.status === "UNCONFIRMED"
    )) {
      return;
    }

    if (
      !window.confirm(
        "Clear all pending HUs?"
      )
    ) {
      focusScanner();
      return;
    }

    updatePending([]);
    setMessage(null);

    focusScanner();
  }

  function handleResolveUnconfirmed(hu) {
    if (registrationLock.current) return;

    const confirmed = window.confirm(
      "Confirm that the previous request " +
      "has finished and you have verified " +
      "that this HU was not registered."
    );

    if (!confirmed) return;

    updatePending(
      pendingRef.current.map((record) =>
        record.hu === hu &&
        record.status === "UNCONFIRMED"
          ? {
              ...record,
              status: "WAITING",
              message: "Verified for retry.",
            }
          : record
      )
    );

    focusScanner();
  }

  // =====================================
  // 8. OPEN CONFIRMATION POPUP
  // =====================================

  function handleRegisterClick() {
    if (
      registrationLock.current ||
      pendingRef.current.length === 0 ||
      !features ||
      (features.deskLocation && !desk)
    ) {
      return;
    }

    if (pendingRef.current.some(
      (record) =>
        record.status === "UNCONFIRMED"
    )) {
      return;
    }

    setConfirmOpen(true);
  }

  // =====================================
  // 9. BULK REGISTRATION
  // =====================================

  async function handleBulkRegister() {
    if (
      registrationLock.current ||
      !features ||
      (features.deskLocation && !desk)
    ) {
      return;
    }

    const submitted = [
      ...pendingRef.current,
    ];

    if (
      submitted.length === 0 ||
      submitted.some(
        (record) =>
          record.status === "UNCONFIRMED"
      )
    ) {
      return;
    }

    registrationLock.current = true;

    setConfirmOpen(false);
    setWorking(true);
    setMessage(null);
    setBatchResult(null);

    try {
      const result = await registerBulkHUs(
        submitted.map(
          (record) => record.hu
        ),

        features.deskLocation
          ? desk.qrValue
          : null
      );

      if (
        !result.summary ||
        !Array.isArray(result.results) ||
        result.results.length !==
          submitted.length
      ) {
        throw new Error(
          "Incomplete batch response."
        );
      }

      // Match results to submitted HUs
      const resultMap = new Map();

      for (const item of result.results) {
        resultMap.set(item.hu, item);
      }

      const validResponse = submitted.every(
        (record) => {
          const item = resultMap.get(record.hu);

          return item &&
            typeof item.success === "boolean";
        }
      );

      if (!validResponse) {
        throw new Error(
          "Batch result could not be verified."
        );
      }

      const successful = submitted.filter(
        (record) =>
          resultMap.get(record.hu).success
      );

      // Prevent known registered HUs
      // from being scanned again
      for (const item of result.results) {
        if (
          item.success ||
          item.status === "ALREADY_REGISTERED"
        ) {
          registeredRef.current.add(item.hu);
        }
      }

      // Keep unsuccessful HUs in the list
      const remaining = submitted
        .filter(
          (record) =>
            !resultMap.get(record.hu).success
        )
        .map((record) => {
          const item =
            resultMap.get(record.hu);

          return {
            hu: record.hu,

            status:
              item.status || "UNCONFIRMED",

            message:
              item.message ||
              "Registration requires review.",
          };
        });

      updatePending(remaining);

      setBatchResult(result);

      // Session summary
      setSessionRegistered(
        (previous) =>
          previous + successful.length
      );

      setSessionActive(
        (previous) =>
          previous + result.summary.active
      );

      setSessionReview(
        (previous) =>
          previous + result.summary.pendingReview
      );

      setMessage({
        type:
          result.summary.registered ===
          result.summary.total
            ? "success"
            : result.summary.registered > 0
              ? "warning"
              : "error",

        text:
          result.message ||
          "Batch processing completed.",
      });

    } catch (error) {
      const status = error.response?.status;

      // Known request-level validation failures
      // from our current backend occur before
      // batch processing begins.
      const rejectedBeforeProcessing = [
        400,
        404,
      ].includes(status);

      if (rejectedBeforeProcessing) {
        setMessage({
          type: "error",

          text:
            error.response?.data?.message ||
            "Batch request was rejected.",
        });

      } else {
        // Timeout/network/server error:
        // Some HUs may already be committed.
        updatePending(
          submitted.map((record) => ({
            ...record,

            status: "UNCONFIRMED",

            message:
              "Check stock and history before retrying.",
          }))
        );

        setMessage({
          type: "warning",

          text:
            "Registration could not be confirmed. " +
            "Some HUs may already be saved. " +
            "Do not immediately resubmit the batch.",
        });
      }

    } finally {
      registrationLock.current = false;

      setWorking(false);

      // Refresh persisted history
      setPage(1);

      setHistoryVersion(
        (previous) => previous + 1
      );

      focusScanner();
    }
  }

  // =====================================
  // 10. END SCANNING SESSION
  // =====================================

  function handleEndSession() {
    if (registrationLock.current) return;

    if (pendingRef.current.length > 0) {
      setMessage({
        type: "warning",

        text:
          "Resolve or remove pending HUs " +
          "before ending the session.",
      });

      return;
    }

    setDesk(null);
    registeredRef.current.clear();

    navigate("/");
  }

  const scannerEnabled =
    Boolean(features) &&
    !deskDialogOpen &&
    !confirmOpen &&
    !working &&
    (
      !features?.deskLocation ||
      Boolean(desk)
    );

  // =====================================
  // 11. INITIAL LOADING
  // =====================================

  if (initialLoading) {
    return (
      <Box
        sx={{
          minHeight: 300,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
        }}
      >
        <CircularProgress />

        <Typography>
          Loading HU-In...
        </Typography>
      </Box>
    );
  }

  if (configError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            onClick={() =>
              window.location.reload()
            }
          >
            Retry
          </Button>
        }
      >
        {configError}
      </Alert>
    );
  }

  // =====================================
  // 12. MAIN PAGE
  // =====================================

  return (
    <Box>

      {/* PAGE HEADER */}

      <Stack
        direction={{
          xs: "column",
          sm: "row",
        }}
        justifyContent="space-between"
        alignItems={{
          xs: "flex-start",
          sm: "center",
        }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography
            variant="h4"
            gutterBottom
          >
            HU-In Registration
          </Typography>

          <Typography color="text.secondary">
            Scan multiple handling units
            and register them together.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          color="inherit"
          startIcon={<LogoutIcon />}
          disabled={working}
          onClick={handleEndSession}
        >
          End Session
        </Button>
      </Stack>

      {/* OPTIONAL DESK POPUP */}

      {features?.deskLocation && (
        <DeskLocationDialog
          open={deskDialogOpen}
          onSuccess={handleDeskSuccess}
          onCancel={handleDeskCancel}
        />
      )}

      {/* ACTIVE DESK */}

      {features?.deskLocation && (
        <Paper sx={{ p: 2.5, mb: 3 }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={2}
          >
            <LocationOnIcon
              color="success"
              sx={{ fontSize: 36 }}
            />

            <Box sx={{ flexGrow: 1 }}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Active Desk Location
              </Typography>

              <Typography
                variant="h6"
                color="success.main"
              >
                {desk?.locationName ||
                  "Not selected"}
              </Typography>
            </Box>

            <Chip
              size="small"
              label={
                desk ? "Active" : "Required"
              }
              color={
                desk ? "success" : "warning"
              }
            />

            <Button
              variant="outlined"
              disabled={
                working ||
                pendingHUs.length > 0
              }
              onClick={handleChangeDesk}
            >
              Change Desk
            </Button>
          </Stack>
        </Paper>
      )}

      {/* CONTINUOUS HU SCANNER */}

      <HUScanner
        enabled={scannerEnabled}
        onScan={handleScan}
        pendingCount={pendingHUs.length}
        maxBatchSize={maxBatchSize}
        focusVersion={focusVersion}
      />

      {/* SESSION SUMMARY */}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, 1fr)",
            md: "repeat(4, 1fr)",
          },
          gap: 2,
          my: 3,
        }}
      >
        {[
          {
            label: "Pending HUs",
            value: pendingHUs.length,
            color: "primary.main",
            icon: <InventoryIcon />,
          },
          {
            label: "Registered",
            value: sessionRegistered,
            color: "success.main",
            icon: <CheckCircleIcon />,
          },
          {
            label: "Pending Review",
            value: sessionReview,
            color: "warning.main",
            icon: <WarningAmberIcon />,
          },
          {
            label: "Batch Limit",
            value: maxBatchSize,
            color: "text.secondary",
            icon: <InventoryIcon />,
          },
        ].map((item) => (
          <Paper
            key={item.label}
            sx={{ p: 2.5 }}
          >
            <Box sx={{ color: item.color }}>
              {item.icon}
            </Box>

            <Typography
              variant="body2"
              color="text.secondary"
            >
              {item.label}
            </Typography>

            <Typography
              variant="h4"
              color={item.color}
              fontWeight={600}
            >
              {item.value}
            </Typography>
          </Paper>
        ))}
      </Box>

      {/* PROCESSING INDICATOR */}

      {working && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Stack spacing={2}>
            <Typography fontWeight={600}>
              Registering {pendingHUs.length} HUs...
            </Typography>

            <LinearProgress />

            <Typography
              variant="body2"
              color="text.secondary"
            >
              Please keep this page open.
              The backend is processing your batch.
            </Typography>
          </Stack>
        </Paper>
      )}

      {/* REGISTRATION MESSAGE */}

      {message && (
        <Alert
          severity={message.type}
          sx={{ mb: 2 }}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      {/* PENDING SCANNING LIST */}

      <PendingHUTable
        records={pendingHUs}
        busy={working}
        onRemove={handleRemove}
        onClear={handleClear}
        onRegister={handleRegisterClick}
        onResolveUnconfirmed={
          handleResolveUnconfirmed
        }
      />

      {/* CONFIRMATION POPUP */}

      <BulkRegistrationDialog
        open={confirmOpen}
        count={pendingHUs.length}
        deskName={
          features?.deskLocation
            ? desk?.locationName
            : null
        }
        onConfirm={handleBulkRegister}
        onCancel={() => {
          setConfirmOpen(false);
          focusScanner();
        }}
      />

      {/* BATCH REGISTRATION RESULTS */}

      {batchResult && (
        <Paper sx={{ p: 3, mt: 3 }}>
          <Typography
            variant="h6"
            gutterBottom
          >
            Last Batch Result
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, 1fr)",
                md: "repeat(4, 1fr)",
              },
              gap: 2,
              mt: 2,
            }}
          >
            {[
              [
                "Total Submitted",
                batchResult.summary.total,
                "text.primary",
              ],
              [
                "Registered",
                batchResult.summary.registered,
                "success.main",
              ],
              [
                "Active",
                batchResult.summary.active,
                "success.main",
              ],
              [
                "Pending Review",
                batchResult.summary.pendingReview,
                "warning.main",
              ],
              [
                "Failed",
                batchResult.summary.failed,
                "error.main",
              ],
              [
                "Unconfirmed",
                batchResult.summary.unconfirmed,
                "warning.main",
              ],
              [
                "Not Processed",
                batchResult.summary.notProcessed,
                "text.secondary",
              ],
              [
                "Duration",
                `${(
                  batchResult.summary.durationMs /
                  1000
                ).toFixed(2)}s`,
                "text.secondary",
              ],
            ].map(([label, value, color]) => (
              <Box key={label}>
                <Typography
                  variant="body2"
                  color="text.secondary"
                >
                  {label}
                </Typography>

                <Typography
                  variant="h5"
                  color={color}
                  fontWeight={600}
                >
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>

          {batchResult.results
            .filter(
              (item) =>
                item.success &&
                item.warnings?.length > 0
            )
            .map((item) => (
              <Alert
                key={item.hu}
                severity="warning"
                sx={{ mt: 2 }}
              >
                <Typography fontWeight={600}>
                  HU: {item.hu}
                </Typography>

                {item.warnings.map(
                  (warning, index) => (
                    <Typography
                      key={index}
                      variant="body2"
                    >
                      {warning}
                    </Typography>
                  )
                )}
              </Alert>
            ))}
        </Paper>
      )}

      {/* HISTORY CONTROLS */}

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mt: 4, mb: 2 }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
        >
          Session active HUs: {sessionActive}
        </Typography>

        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          disabled={historyLoading}
          onClick={loadHistory}
        >
          Refresh History
        </Button>
      </Stack>

      {historyError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
        >
          {historyError}
        </Alert>
      )}

      {/* REGISTRATION HISTORY */}

      <HUInHistoryTable
        records={history}
        loading={historyLoading}
        total={total}
        page={page}
        limit={limit}
        showDesk={true}
        onPageChange={setPage}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
      />

    </Box>
  );
}
