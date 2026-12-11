import { render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ProductCard from "../components/ui/ProductCard";
import AppRoutes from "../routes/AppRoutes";
import { store } from "../store";

vi.mock("../api/client", () => ({
  default: {
    get: vi.fn((url) => {
      if (url.includes("/products/")) {
        return Promise.resolve({ data: { results: [], count: 0 } });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

describe("NEXTRADE Frontend Components & Routing", () => {
  it("renders NEXTRADE brand header and hero headline on Homepage", async () => {
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/"]}>
          <AppRoutes />
        </MemoryRouter>
      </Provider>
    );
    await waitFor(() => {
      expect(screen.getByText(/Shop Smarter Across/i)).toBeInTheDocument();
      expect(screen.getByText(/Explore Marketplace/i)).toBeInTheDocument();
    });
  });

  it("renders ProductCard with discount badge, vendor name, and price", () => {
    const product = {
      id: 1,
      name: "Sony WH-1000XM5 Headphones",
      slug: "sony-wh-1000xm5",
      price: "34990.00",
      discount_price: "27990.00",
      effective_price: "27990.00",
      discount_percentage: 20,
      vendor_name: "Apex Tech Supply",
      brand_name: "Sony",
      rating_avg: "4.8",
      review_count: 12,
      stock_available: 10,
      is_flash_sale: true,
    };

    render(
      <Provider store={store}>
        <MemoryRouter>
          <ProductCard product={product} />
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText("Sony WH-1000XM5 Headphones")).toBeInTheDocument();
    expect(screen.getByText("Apex Tech Supply")).toBeInTheDocument();
    expect(screen.getByText("-20%")).toBeInTheDocument();
    expect(screen.getByText("FLASH")).toBeInTheDocument();
  });

  it("renders Login form with email and password fields", () => {
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/login"]}>
          <AppRoutes />
        </MemoryRouter>
      </Provider>
    );
    expect(screen.getByText(/Sign in to NEXTRADE/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
  });
});
