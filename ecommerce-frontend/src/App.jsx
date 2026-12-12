import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";

// The home page is what almost every visitor sees first, so it ships in
// the main bundle. Every other page is downloaded only when it's opened,
// so shoppers never download the admin panel or chart code.
import Home from "./pages/Home";

import IntroSplash from "./components/IntroSplash";
import ScrollEffects from "./components/ScrollEffects";
import PageLoader from "./components/PageLoader";
import { trackVisit } from "./services/tracking";

const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Orders = lazy(() => import("./pages/Orders"));
const Profile = lazy(() => import("./pages/Profile"));

const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminProducts = lazy(() => import("./pages/AdminProducts"));
const AddProduct = lazy(() => import("./pages/AddProduct"));
const EditProduct = lazy(() => import("./pages/EditProduct"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const AdminInsights = lazy(() => import("./pages/AdminInsights"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));

function App() {

    // Anonymous daily visit count for the super admin dashboard
    useEffect(() => {
        trackVisit();
    }, []);

    return (
        <>
            {/* Opening title card, once per browser session */}
            <IntroSplash />

            {/* Reveal-on-scroll, progress bar, back-to-top (all pages) */}
            <ScrollEffects />

            <Suspense fallback={<PageLoader />}>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/product/:id" element={<ProductDetails />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/wishlist" element={<Wishlist />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />

                    {/* Admin */}
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/admin/products" element={<AdminProducts />} />
                    <Route path="/admin/add-product" element={<AddProduct />} />
                    <Route path="/admin/edit-product" element={<EditProduct />} />
                    <Route path="/admin/orders" element={<AdminOrders />} />
                    <Route path="/admin/insights" element={<AdminInsights />} />
                    <Route path="/admin/users" element={<AdminUsers />} />

                    {/* Old addresses */}
                    <Route path="/admin/analytics" element={<Navigate to="/admin/insights" replace />} />
                    <Route path="/admin/promote" element={<Navigate to="/admin/users" replace />} />

                    {/* Unknown address: back to the shop */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </>
    );
}

export default App;
