import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../../api/client";
import { extractErrorMessage } from "../../utils/format";

const savedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem("nt_user") || "null");
  } catch {
    return null;
  }
})();

export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await api.post("/auth/login/", credentials);
      localStorage.setItem("nt_access_token", res.data.access);
      localStorage.setItem("nt_refresh_token", res.data.refresh);
      localStorage.setItem("nt_user", JSON.stringify(res.data.user));
      return res.data.user;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, "Invalid email or password."));
    }
  }
);

export const registerUser = createAsyncThunk(
  "auth/register",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await api.post("/auth/register/", payload);
      localStorage.setItem("nt_access_token", res.data.access);
      localStorage.setItem("nt_refresh_token", res.data.refresh);
      localStorage.setItem("nt_user", JSON.stringify(res.data.user));
      return res.data.user;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, "Registration failed."));
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  "auth/fetchMe",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get("/users/me/");
      localStorage.setItem("nt_user", JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const logoutUser = createAsyncThunk("auth/logout", async () => {
  const refresh = localStorage.getItem("nt_refresh_token");
  try {
    if (refresh) {
      await api.post("/auth/logout/", { refresh });
    }
  } catch {
    // ignore blacklist error if token already expired
  } finally {
    localStorage.removeItem("nt_access_token");
    localStorage.removeItem("nt_refresh_token");
    localStorage.removeItem("nt_user");
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: savedUser,
    isAuthenticated: Boolean(localStorage.getItem("nt_access_token") && savedUser),
    loading: false,
    error: null,
  },
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
    setUser(state, action) {
      state.user = action.payload;
      state.isAuthenticated = Boolean(action.payload);
      if (action.payload) {
        localStorage.setItem("nt_user", JSON.stringify(action.payload));
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const { clearAuthError, setUser } = authSlice.actions;
export default authSlice.reducer;
