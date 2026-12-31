import { Component, lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageState } from './components/common/PageState';
import { StoreLayout } from './layouts/StoreLayout';
import { useAuth, watchSession } from './store/auth';
import { policyLinks } from './config/storePolicies';

function page(load, name) {
  return lazy(async () => ({ default: (await load())[name] }));
}

const AdminLayout = page(() => import('./layouts/AdminLayout'), 'AdminLayout');
const Landing = page(() => import('./pages/store/Landing'), 'Landing');
const Shop = page(() => import('./pages/store/Shop'), 'Shop');
const NewArrivals = page(() => import('./pages/store/NewArrivals'), 'NewArrivals');
const ProductDetail = page(() => import('./pages/store/ProductDetail'), 'ProductDetail');
const Cart = page(() => import('./pages/store/Cart'), 'Cart');
const AuthPage = page(() => import('./pages/store/AuthPages'), 'AuthPage');
const Wishlist = page(() => import('./pages/store/Wishlist'), 'Wishlist');
const Profile = page(() => import('./pages/store/Profile'), 'Profile');
const Checkout = page(() => import('./pages/store/Checkout'), 'Checkout');
const Payment = page(() => import('./pages/store/Payment'), 'Payment');
const OrderSuccess = page(() => import('./pages/store/Orders'), 'OrderSuccess');
const CustomerOrders = page(() => import('./pages/store/Orders'), 'Orders');
const Contact = page(() => import('./pages/store/Contact'), 'Contact');
const StorePolicy = page(() => import('./pages/store/StorePolicy'), 'StorePolicy');
const NotFound = page(() => import('./pages/store/NotFound'), 'NotFound');
const Dashboard = page(() => import('./pages/admin/Dashboard'), 'Dashboard');
const Products = page(() => import('./pages/admin/Products'), 'Products');
const ProductForm = page(() => import('./pages/admin/ProductForm'), 'ProductForm');
const Categories = page(() => import('./pages/admin/Categories'), 'Categories');
const Coupons = page(() => import('./pages/admin/Coupons'), 'Coupons');
const Shipping = page(() => import('./pages/admin/Shipping'), 'Shipping');
const Customers = page(() => import('./pages/admin/Operations'), 'Customers');
const OrderDetail = page(() => import('./pages/admin/Operations'), 'OrderDetail');
const AdminOrders = page(() => import('./pages/admin/Operations'), 'Orders');

class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return <PageState type="error" message="This page could not load. Refresh to try again." retry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}

function Guard({ children, admin = false }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <PageState label="Checking your account…" />;
  const from = location.pathname + location.search + location.hash;
  if (admin) {
    if (user?.role === 'admin') return children;
    return <Navigate to={user ? '/' : '/login'} replace />;
  }
  if (user?.role === 'user') return children;
  return <Navigate to="/login" replace state={{ from, couponCode: location.state?.couponCode }} />;
}

export default function App() {
  const { pathname } = useLocation();
  const error = useAuth((state) => state.sessionError);
  useEffect(watchSession, []);
  const publicPage = /^\/(?:shop|category\/[^/]+|product\/[^/]+|new-arrivals|contact)?\/?$/.test(pathname)
    || policyLinks.some(([path]) => path === pathname.replace(/\/+$/, ''));
  if (error && !publicPage) return <PageState type="error" message={error} retry={useAuth.getState().refresh} />;
  return <PageBoundary>
    <Suspense fallback={<PageState />}>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<Landing />} />
          <Route path="new-arrivals" element={<NewArrivals />} />
          <Route path="shop" element={<Shop />} />
          <Route path="category/:slug" element={<Shop />} />
          <Route path="product/:id" element={<ProductDetail />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Guard><Checkout /></Guard>} />
          <Route path="payment/:id" element={<Guard><Payment /></Guard>} />
          <Route path="order-success/:id" element={<Guard><OrderSuccess /></Guard>} />
          <Route path="orders" element={<Guard><CustomerOrders /></Guard>} />
          <Route path="orders/:id" element={<Guard><CustomerOrders /></Guard>} />
          <Route path="login" element={<AuthPage />} />
          <Route path="register" element={<AuthPage register />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="profile" element={<Profile />} />
          <Route path="contact" element={<Contact />} />
          {policyLinks.map(([path]) => <Route key={path} path={path.slice(1)} element={<StorePolicy />} />)}
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin/login" element={<Navigate to="/login" replace />} />
        <Route path="admin" element={<Guard admin><AdminLayout /></Guard>}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id/edit" element={<ProductForm />} />
          <Route path="categories" element={<Categories />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="shipping" element={<Shipping />} />
          <Route path="customers" element={<Customers />} />
          <Route path="*" element={<NotFound admin />} />
        </Route>
      </Routes>
    </Suspense>
  </PageBoundary>;
}
