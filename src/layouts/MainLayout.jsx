import { useState } from "react";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from "@mui/material";

import DashboardIcon from "@mui/icons-material/Dashboard";
import SyncIcon from "@mui/icons-material/Sync";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import InventoryIcon from "@mui/icons-material/Inventory";
import PrintIcon from "@mui/icons-material/Print";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import HistoryIcon from "@mui/icons-material/History";
import AssessmentIcon from "@mui/icons-material/Assessment";
import SettingsIcon from "@mui/icons-material/Settings";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";

import { Link, Outlet, useLocation } from "react-router-dom";

const drawerWidth = 230;

const menuItems = [
  { label: "Dashboard", path: "/", icon: DashboardIcon },
  { label: "Data Update", path: "/data-update", icon: SyncIcon },
  { label: "HU-In", path: "/hu-in", icon: QrCodeScannerIcon },
  { label: "HU-Mixing", path: "/hu-mixing", icon: InventoryIcon },
  { label: "Mergeable", path: "/mergeable", icon: PrintIcon },
  { label: "HU-Out", path: "/hu-out", icon: LocalShippingIcon },
  { label: "Stock Sent History", path: "/stock-history", icon: HistoryIcon },
  { label: "Reports", path: "/reports", icon: AssessmentIcon },
  { label: "Settings", path: "/settings", icon: SettingsIcon },
  {
    label: "User Management",
    path: "/user-management",
    icon: ManageAccountsIcon,
    adminOnly: true,
  },
];

export default function MainLayout({ currentUser, onLogout }) {
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const visibleMenuItems = menuItems.filter(
    (item) => !item.adminOnly || currentUser.role === "ADMIN",
  );

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setLogoutError("");

    try {
      await onLogout();
    } catch (error) {
      setLogoutError(
        error.response?.data?.message ||
          "Could not confirm sign-out. Please try again before leaving this PC.",
      );
      setSigningOut(false);
    }
  }

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar
        position="fixed"
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}
      >
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            OMEGALINE | IBMS
          </Typography>

          <Typography
            variant="body2"
            sx={{ display: { xs: "none", md: "block" } }}
          >
            IBMS
          </Typography>

          <Typography variant="body2">{currentUser.username}</Typography>

          <Button
            color="inherit"
            size="small"
            variant="outlined"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
            backgroundColor: "#173B59",
            color: "#FFFFFF",
          },
        }}
      >
        <Toolbar />

        <List
          component="nav"
          aria-label="Main navigation"
          sx={{ px: 1, py: 2 }}
        >
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const selected = location.pathname === item.path;

            return (
              <ListItemButton
                key={item.path}
                component={Link}
                to={item.path}
                selected={selected}
                aria-current={selected ? "page" : undefined}
                sx={{
                  borderRadius: 1,
                  mb: 0.5,
                  "&.Mui-selected": { backgroundColor: "#2563EB" },
                  "&.Mui-selected:hover": { backgroundColor: "#1D4ED8" },
                }}
              >
                <ListItemIcon sx={{ color: "#FFFFFF", minWidth: 38 }}>
                  <Icon />
                </ListItemIcon>

                <ListItemText primary={item.label} />
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>

      <Box
        component="main"
        sx={{ flexGrow: 1, minWidth: 0, p: 3, boxSizing: "border-box" }}
      >
        <Toolbar />

        {logoutError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {logoutError}
          </Alert>
        )}

        <Outlet context={{ currentUser }} />
      </Box>
    </Box>
  );
}
