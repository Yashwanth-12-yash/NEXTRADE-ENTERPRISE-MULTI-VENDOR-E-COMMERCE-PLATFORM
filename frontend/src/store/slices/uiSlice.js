import { createSlice } from "@reduxjs/toolkit";

const initialDark = localStorage.getItem("nt_theme") === "dark";
if (initialDark) {
  document.documentElement.classList.add("dark");
}

const uiSlice = createSlice({
  name: "ui",
  initialState: {
    darkMode: initialDark,
    compareItems: [],
    toasts: [],
  },
  reducers: {
    toggleDarkMode(state) {
      state.darkMode = !state.darkMode;
      localStorage.setItem("nt_theme", state.darkMode ? "dark" : "light");
      if (state.darkMode) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    },
    toggleCompareItem(state, action) {
      const product = action.payload;
      const idx = state.compareItems.findIndex((p) => p.id === product.id);
      if (idx >= 0) {
        state.compareItems.splice(idx, 1);
      } else if (state.compareItems.length < 4) {
        state.compareItems.push(product);
      }
    },
    clearCompare(state) {
      state.compareItems = [];
    },
    pushToast(state, action) {
      state.toasts.push({
        id: Date.now() + Math.random(),
        type: action.payload.type || "info",
        message: action.payload.message,
      });
    },
    dismissToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  toggleDarkMode,
  toggleCompareItem,
  clearCompare,
  pushToast,
  dismissToast,
} = uiSlice.actions;
export default uiSlice.reducer;
