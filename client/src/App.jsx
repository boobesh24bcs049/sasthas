import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminLayout } from './layouts/AdminLayout';
import { useAuth } from './store/auth';
import { AdminLogin } from './pages/admin/AdminLogin';
import { Dashboard } from './pages/admin/Dashboard';
import { Products } from './pages/admin/Products';
import { ProductForm } from './pages/admin/ProductForm';
import { Categories } from './pages/admin/Categories';
import { Coupons } from './pages/admin/Coupons';
import { Customers, OrderDetail, Orders as AdminOrders } from './pages/admin/Operations';
import { StoreLayout } from './layouts/StoreLayout';
import { Landing } from './pages/store/Landing';
import { Shop } from './pages/store/Shop';
import { NewArrivals } from './pages/store/NewArrivals';
import { ProductDetail } from './pages/store/ProductDetail';
import { Cart } from './pages/store/Cart';
import { AuthPage } from './pages/store/AuthPages';
import { Wishlist } from './pages/store/Wishlist';
import { Profile } from './pages/store/Profile';
import { Checkout } from './pages/store/Checkout';
import { Payment } from './pages/store/Payment';
import { OrderSuccess, Orders as CustomerOrders } from './pages/store/Orders';
import { Contact } from './pages/store/Contact';
import { NotFound } from './pages/store/NotFound';

function Guard({ children }) { const { user, ready, refresh } = useAuth(); useEffect(() => { if (!ready) refresh(); }, [ready, refresh]); if (!ready) return <main className="grid min-h-[100dvh] place-items-center bg-cream">Loading…</main>; return user?.role === 'admin' ? children : <Navigate to="/admin/login" replace />; }
function CustomerGuard({ children }) {
  const { user, ready, refresh } = useAuth();
  const location = useLocation();
  useEffect(() => { if (!ready) refresh(); }, [ready, refresh]);
  if (!ready) return <main className="grid min-h-[60dvh] place-items-center">Loading…</main>;
  if (user?.role === 'user') return children;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}`, couponCode: location.state?.couponCode }} />;
}
export default function App() { return <Routes><Route element={<StoreLayout />}><Route path="/" element={<Landing />} /><Route path="/new-arrivals" element={<NewArrivals />} /><Route path="/shop" element={<Shop />} /><Route path="/category/:slug" element={<Shop />} /><Route path="/product/:id" element={<ProductDetail />} /><Route path="/cart" element={<Cart />} /><Route path="/checkout" element={<CustomerGuard><Checkout /></CustomerGuard>} /><Route path="/payment/:id" element={<CustomerGuard><Payment /></CustomerGuard>} /><Route path="/order-success/:id" element={<CustomerGuard><OrderSuccess /></CustomerGuard>} /><Route path="/orders" element={<CustomerGuard><CustomerOrders /></CustomerGuard>} /><Route path="/orders/:id" element={<CustomerGuard><CustomerOrders /></CustomerGuard>} /><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage register />} /><Route path="/wishlist" element={<Wishlist />} /><Route path="/profile" element={<Profile />} /><Route path="/contact" element={<Contact />} /></Route><Route path="/admin/login" element={<AdminLogin />} /><Route path="/admin" element={<Guard><AdminLayout /></Guard>}><Route index element={<Dashboard />} /><Route path="products" element={<Products />} /><Route path="products/new" element={<ProductForm />} /><Route path="products/:id/edit" element={<ProductForm />} /><Route path="categories" element={<Categories />} /><Route path="coupons" element={<Coupons />} /><Route path="orders" element={<AdminOrders />} /><Route path="orders/:id" element={<OrderDetail />} /><Route path="customers" element={<Customers />} /></Route><Route path="*" element={<NotFound />} /></Routes>; }
