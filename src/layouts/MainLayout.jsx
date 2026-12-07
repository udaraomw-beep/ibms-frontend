
import {
  AppBar,
  Box,
  Toolbar,
  Typography,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from "@mui/material";

import DashboardIcon from "@mui/icons-material/Dashboard";
import SyncIcon from "@mui/icons-material/Sync";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import InventoryIcon from "@mui/icons-material/Inventory";
import PrintIcon from "@mui/icons-material/Print";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import HistoryIcon from "@mui/icons-material/History";
import AssessmentIcon from "@mui/icons-material/Assessment";

import {
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";

const drawerWidth = 230;

const menuItems = [
  {
    label: "Dashboard",
    path: "/",
    icon: DashboardIcon,
    ready: true,
  },
  {
    label: "Data Update",
    path: "/data-update",
    icon: SyncIcon,
    ready: true,
  },
  {
    label: "HU-In",
    path: "/hu-in",
    icon: QrCodeScannerIcon,
    ready: true,
  },
  {
    label: "HU-Location",
    path: "/hu-location",
    icon: LocationOnIcon,
    ready: false,
  },
  {
    label: "HU-Mixing",
    path: "/hu-mixing",
    icon: InventoryIcon,
    ready: true,
  },
  {
    label: "Mergeable",
    path: "/mergeable",
    icon: PrintIcon,
    ready: false,
  },
  {
    label: "HU-Out",
    path: "/hu-out",
    icon: LocalShippingIcon,
    ready: false,
  },
  {
    label: "Stock Sent History",
    path: "/stock-history",
    icon: HistoryIcon,
    ready: false,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: AssessmentIcon,
    ready: false,
  },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar
        position="fixed"
        sx={{
          zIndex: (theme) =>
            theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar>
          <Typography
            variant="h6"
            sx={{ flexGrow: 1 }}
          >
            OMEGALINE | IBMS
          </Typography>

          <Typography variant="body2">
            Development
          </Typography>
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

        <List sx={{ px: 1, py: 2 }}>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <ListItemButton
                key={item.path}
                disabled={!item.ready}
                selected={
                  location.pathname === item.path
                }
                onClick={() => navigate(item.path)}
                sx={{
                  borderRadius: 1,
                  mb: 0.5,

                  "&.Mui-selected": {
                    backgroundColor: "#2563EB",
                  },

                  "&.Mui-selected:hover": {
                    backgroundColor: "#1D4ED8",
                  },
                }}
              >
                <ListItemIcon
                  sx={{ color: "#FFFFFF", minWidth: 38 }}
                >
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
        sx={{
          flexGrow: 1,
          minWidth: 0,
          p: 3,
          boxSizing: "border-box",
        }}
      >
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
}
