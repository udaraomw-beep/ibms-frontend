import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  palette: {
    primary: {
      main: "#173B59",
    },

    secondary: {
      main: "#2563EB",
    },

    success: {
      main: "#0D9488",
    },

    warning: {
      main: "#D97706",
    },

    background: {
      default: "#F3F6FA",
      paper: "#FFFFFF",
    },
  },

  typography: {
    fontFamily: '"Segoe UI", Arial, sans-serif',

    h4: {
      fontWeight: 700,
    },

    h5: {
      fontWeight: 600,
    },

    h6: {
      fontWeight: 600,
    },
  },

  shape: {
    borderRadius: 8,
  },

  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
  },
});

export default theme;