import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../../api/client";
import { extractErrorMessage } from "../../utils/format";

export const fetchCart = createAsyncThunk("cart/fetch", async (_, { rejectWithValue }) => {
  try {
    const res = await api.get("/cart/");
    return res.data;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const addToCart = createAsyncThunk(
  "cart/addItem",
  async ({ product_id, variant_id = null, quantity = 1 }, { rejectWithValue }) => {
    try {
      const res = await api.post("/cart/items/", { product_id, variant_id, quantity });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, "Unable to add to cart."));
    }
  }
);

export const updateCartItem = createAsyncThunk(
  "cart/updateItem",
  async ({ itemId, quantity }, { rejectWithValue }) => {
    try {
      const res = await api.patch(`/cart/items/${itemId}/`, { quantity });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, "Unable to update quantity."));
    }
  }
);

export const removeCartItem = createAsyncThunk(
  "cart/removeItem",
  async (itemId, { rejectWithValue }) => {
    try {
      const res = await api.delete(`/cart/items/${itemId}/`);
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const applyCartCoupon = createAsyncThunk(
  "cart/applyCoupon",
  async (code, { rejectWithValue }) => {
    try {
      const res = await api.post("/cart/apply-coupon/", { code });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, "Invalid coupon code."));
    }
  }
);

export const removeCartCoupon = createAsyncThunk(
  "cart/removeCoupon",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.post("/cart/remove-coupon/");
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

const initialCart = {
  items: [],
  item_count: 0,
  subtotal: "0.00",
  product_savings: "0.00",
  coupon_code: "",
  coupon_discount: "0.00",
  shipping_fee: "0.00",
  free_shipping_threshold: "99.00",
  tax_amount: "0.00",
  grand_total: "0.00",
  loading: false,
  error: null,
};

const cartSlice = createSlice({
  name: "cart",
  initialState: initialCart,
  reducers: {
    resetCartState() {
      return initialCart;
    },
  },
  extraReducers: (builder) => {
    const applyFulfilled = (state, action) => {
      Object.assign(state, action.payload);
      state.loading = false;
      state.error = null;
    };
    const applyPending = (state) => {
      state.loading = true;
      state.error = null;
    };
    const applyRejected = (state, action) => {
      state.loading = false;
      state.error = action.payload;
    };
    [fetchCart, addToCart, updateCartItem, removeCartItem, applyCartCoupon, removeCartCoupon].forEach(
      (thunk) => {
        builder
          .addCase(thunk.pending, applyPending)
          .addCase(thunk.fulfilled, applyFulfilled)
          .addCase(thunk.rejected, applyRejected);
      }
    );
  },
});

export const { resetCartState } = cartSlice.actions;
export default cartSlice.reducer;
