import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import ProductListPage from "./ProductListPage";

export default function CategoryPage() {
  const { slug } = useParams();
  const [catName, setCatName] = useState(slug);

  useEffect(() => {
    api
      .get(`/categories/${slug}/`)
      .then((res) => setCatName(res.data.name))
      .catch(() => setCatName(slug));
  }, [slug]);

  return <ProductListPage fixedCategory={slug} pageTitle={`Category: ${catName}`} />;
}
