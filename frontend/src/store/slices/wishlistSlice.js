import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../../api/client";
import { extractErrorMessage } from "../../utils/format";

export const fetchWishlist = createAsyncThunk(
  "wishlist/fetch",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get("/wishlist/");
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const addToWishlist = createAsyncThunk(
  "wishlist/add",
  async (productId, { rejectWithValue }) => {
    try {
      const res = await api.post("/wishlist/items/", { product_id: productId });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const removeFromWishlist = createAsyncThunk(
  "wishlist/remove",
  async (itemId, { rejectWithValue }) => {
    try {
      const res = await api.delete(`/wishlist/items/${itemId}/`);
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const moveWishlistToCart = createAsyncThunk(
  "wishlist/moveToCart",
  async (itemId, { rejectWithValue }) => {
    try {
      const res = await api.post(`/wishlist/items/${itemId}/move-to-cart/`);
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState: { items: [], count: 0, loading: false, error: null },
  reducers: {
    resetWishlist(state) {
      state.items = [];
      state.count = 0;
    },
  },
  extraReducers: (builder) => {
    [fetchWishlist, addToWishlist, removeFromWishlist, moveWishlistToCart].forEach(
      (thunk) => {
        builder
          .addCase(thunk.pending, (state) => {
            state.loading = true;
            state.error = null;
          })
          .addCase(thunk.fulfilled, (state, action) => {
            state.loading = false;
            state.items = action.payload.items || [];
            state.count = action.payload.count || 0;
          })
          .addCase(thunk.rejected, (state, action) => {
            state.loading = false;
            state.error = action.payload;
          });
      }
    );
  },
});

export const { resetWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
