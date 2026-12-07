
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Alert,
  Box,
} from "@mui/material";

import InventoryIcon from "@mui/icons-material/Inventory";

export default function BulkRegistrationDialog({
  open,
  count,
  deskName,
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      disableRestoreFocus
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle>
        Confirm HU Registration
      </DialogTitle>

      <DialogContent>
        <Box
          sx={{
            textAlign: "center",
            py: 2,
          }}
        >
          <InventoryIcon
            sx={{
              fontSize: 65,
              color: "primary.main",
            }}
          />

          <Typography
            variant="h3"
            fontWeight={700}
          >
            {count}
          </Typography>

          <Typography color="text.secondary">
            Handling units
          </Typography>

          {deskName && (
            <Typography
              fontWeight={600}
              sx={{ mt: 2 }}
            >
              Desk: {deskName}
            </Typography>
          )}
        </Box>

        <Alert severity="info">
          Valid HUs will be registered in
          the system. Invalid or duplicate
          HUs will be reported separately.
        </Alert>
      </DialogContent>

      <DialogActions sx={{ p: 3 }}>
        <Button onClick={onCancel}>
          Cancel
        </Button>

        <Button
          variant="contained"
          disabled={count === 0}
          onClick={onConfirm}
        >
          Confirm Registration
        </Button>
      </DialogActions>
    </Dialog>
  );
}
