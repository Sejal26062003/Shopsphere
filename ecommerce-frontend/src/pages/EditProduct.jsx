import { Navigate, useSearchParams } from "react-router-dom";

import AdminLayout from "../components/admin/AdminLayout";
import ProductForm from "../components/admin/ProductForm";

function EditProduct() {

    const [searchParams] = useSearchParams();
    const id = searchParams.get("id");

    // Only a positive whole number is a valid product id
    if (!/^\d+$/.test(id || "")) {
        return <Navigate to="/admin/products" replace />;
    }

    return (
        <AdminLayout
            eyebrow={`Product #${id}`}
            title={<>Edit <em>product</em></>}
            subtitle="Changes go live in the store as soon as you save."
        >
            <ProductForm key={id} productId={id} />
        </AdminLayout>
    );
}

export default EditProduct;
