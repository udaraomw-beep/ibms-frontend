import {
  Box,
  Typography,
  Paper,
  Button,
} from "@mui/material";

import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Dashboard
      </Typography>

      <Typography
        color="text.secondary"
        sx={{ mb: 3 }}
      >
        Incomplete Box Management System
      </Typography>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Welcome to IBMS
        </Typography>

        <Typography sx={{ mb: 2 }}>
          Manage source data, incomplete boxes,
          mixing operations and stock transfers.
        </Typography>

        <Button
          variant="contained"
          onClick={() => navigate("/data-update")}
        >
          Open Data Update
        </Button>
      </Paper>
    </Box>
  );
}