import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import ProductListPage from "./ProductListPage";

export default function BrandPage() {
  const { slug } = useParams();
  const [brandName, setBrandName] = useState(slug);

  useEffect(() => {
    api
      .get(`/brands/${slug}/`)
      .then((res) => setBrandName(res.data.name))
      .catch(() => setBrandName(slug));
  }, [slug]);

  return <ProductListPage fixedBrand={slug} pageTitle={`Brand Store: ${brandName}`} />;
}
