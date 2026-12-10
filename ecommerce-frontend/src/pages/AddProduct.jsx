import AdminLayout from "../components/admin/AdminLayout";
import ProductForm from "../components/admin/ProductForm";

function AddProduct() {


    return (
        <AdminLayout
            eyebrow="Catalogue"
            title={<>Add a <em>product</em></>}
            subtitle="Name, price, private cost, stock and up to 6 photos."
        >
            <ProductForm />
        </AdminLayout>
    );
}

export default AddProduct;
