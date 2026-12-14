import React from "react";
import { getAllDeliverablesMeta } from "@/lib/deliverables";
import { getProducts } from "@/lib/seo";
import { StoreClient } from "./StoreClient";

export default function StorePage() {
  const products = getProducts();
  const allDeliverables = getAllDeliverablesMeta();
  return <StoreClient products={products} allDeliverables={allDeliverables} />;
}
