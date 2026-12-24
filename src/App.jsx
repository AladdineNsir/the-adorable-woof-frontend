import { lazy, Suspense, useCallback, useLayoutEffect, useState } from "react";

import { Routes, Route, Outlet, useLocation, useParams } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { CartProvider } from "./context/CartContext";

import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import ScrollToTop from "./components/ScrollToTop";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CookieConsent from "./components/CookieConsent";
import Dashboard from "./admin/pages/Dashboard";
import ProductDetails from "./pages/ProductDetails";
import { Toaster } from "react-hot-toast";
import { Navigate } from "react-router-dom";
import SEO from "./components/SEO";
import AnalyticsProvider from "./analytics/AnalyticsProvider";
// import WhatsAppButton from "./components/WhatsAppButton";
import PromoBanner from "./components/PromoBanner";
import { loadRoute } from "./config/routePreloads";
import { PageSkeleton } from "./components/LoadingSkeleton";
import IntroAnimation from "./components/IntroAnimation";
import Home from "./pages/Home";

/* ================= WEBSITE ================= */

const INTRO_SESSION_KEY = "velora-home-intro-played";

function shouldPlayHomeIntro(pathname) {
  return (
    typeof window !== "undefined" &&
    pathname === "/" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    window.sessionStorage.getItem(INTRO_SESSION_KEY) !== "true"
  );
}

// const Home = lazy(() => loadRoute("/") || import("./pages/Home"));
// const About = lazy(() => loadRoute("/about") || import("./pages/About"));
// const Shop = lazy(() => loadRoute("/shop") || import("./pages/Shop"));
// const PackDetails = lazy(() => import("./pages/PackDetails"));
// const Cart = lazy(() => loadRoute("/cart") || import("./pages/Cart"));
// const ContactPage = lazy(() => loadRoute("/contact") || import("./pages/Contact"));
// const SizeGuide = lazy(() => loadRoute("/size-guide") || import("./pages/SizeGuide"));
// const FAQ = lazy(() => loadRoute("/faq") || import("./pages/FAQ"));
// const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const About = lazy(() => import("./pages/About"));

const Shop = lazy(() => import("./pages/Shop"));

const PackDetails = lazy(() => import("./pages/PackDetails"));

const Cart = lazy(() => import("./pages/Cart"));

const ContactPage = lazy(() => import("./pages/Contact"));

const SizeGuide = lazy(() => import("./pages/SizeGuide"));

const FAQ = lazy(() => import("./pages/FAQ"));

const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));

/* ================= AUTH ================= */

const Login = lazy(() => loadRoute("/login") || import("./pages/Login"));
const Register = lazy(() => loadRoute("/register") || import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));

/* ================= USER ================= */

const Profile = lazy(() => import("./pages/Profile"));
const EditProfile = lazy(() => import("./pages/EditProfile"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const OrderDetails = lazy(() => import("./pages/OrderDetails"));

/* ================= ADMIN ================= */

const AdminLayout = lazy(() => import("./admin/layouts/AdminLayout"));
const Products = lazy(() => import("./admin/pages/Products"));
const AddProduct = lazy(() => import("./admin/pages/AddProduct"));
const EditProduct = lazy(() => import("./admin/pages/EditProduct"));
const Packs = lazy(() => import("./admin/pages/Packs"));
const AddPack = lazy(() => import("./admin/pages/AddPack"));
const EditPack = lazy(() => import("./admin/pages/EditPack"));
const Categories = lazy(() => import("./admin/pages/Categories"));
const AddCategory = lazy(() => import("./admin/pages/AddCategory"));
const EditCategory = lazy(() => import("./admin/pages/EditCategory"));
const SubCategories = lazy(() => import("./admin/pages/SubCategories"));
const AddSubCategory = lazy(() => import("./admin/pages/AddSubCategory"));
const EditSubCategory = lazy(() => import("./admin/pages/EditSubCategory"));
const AdminOrders = lazy(() => import("./admin/pages/Orders"));
const AdminOrderDetails = lazy(() => import("./admin/pages/OrderDetails"));
const Clients = lazy(() => import("./admin/pages/Clients"));
const Settings = lazy(() => import("./admin/pages/Settings"));
const Tracking = lazy(() => import("./admin/pages/Tracking"));
const QrCodePage = lazy(() => import("./admin/pages/QrCode"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (failureCount >= 2) return false;
        return !error?.response || error.response.status >= 500;
      },
    },
  },
});

const NotFoundPage = () => (
  <main className="flex min-h-[70vh] items-center justify-center bg-[#F7F3EC] px-6 text-center">
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-velora-gold">Erreur 404</p>
      <h1 className="mt-3 font-premium text-3xl font-bold text-velora-dark">Cette page est introuvable</h1>
      <p className="mt-3 text-sm text-velora-textGray">Le lien est peut-être expiré ou l’adresse est incorrecte.</p>
      <a href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-velora-gold px-5 text-sm font-semibold text-white">Retour à l’accueil</a>
    </div>
  </main>
);

function LegacyProductRedirect() {
  const { id } = useParams();
  return <Navigate to={`/produit/${id}`} replace />;
}

function WebsiteLayout({ logoAnimationStarted }) {
  return (
    <div>
      <SEO />
      <header className="fixed inset-x-0 top-0 z-50 md:sticky">
        <PromoBanner />
        <Navbar logoAnimationStarted={logoAnimationStarted} />
      </header>
      <div className="h-[100px] shrink-0 md:hidden" aria-hidden="true" />

      <main className="flex-grow">
        <Outlet />
      </main>

      <Footer />

      {/* <WhatsAppButton /> */}

    </div>
  );
}
function AppRoutes({ introActive, logoAnimationStarted }) {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <Routes>

      {/* ================= WEBSITE ================= */}

      <Route
        element={
          <WebsiteLayout
            logoAnimationStarted={logoAnimationStarted}
          />
        }
      >

        <Route
          path="/"
          element={<Home introActive={introActive} />}
        />

        <Route path="/shop" element={<Shop />} />

        <Route path="/pack/:id" element={<PackDetails />} />

        <Route
          path="/produit/:id"
          element={<ProductDetails />}
        />

        <Route path="/product/:id" element={<LegacyProductRedirect />} />

        <Route
          path="/cart"
          element={<Cart />}
        />

        <Route
          path="/about"
          element={<About />}
        />

        <Route
          path="/contact"
          element={<ContactPage />}
        />

        <Route
          path="/size-guide"
          element={<SizeGuide />}
        />

                  {/* Personalisation removed */}
        

        <Route path="/faq" element={<FAQ />} />

      </Route>

      {/* ================= AUTH ================= */}

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />

      {/* ================= CLIENT ================= */}

      <Route element={<ProtectedRoute />}>

        <Route
          path="/account"
          element={<Profile />}
        />

        <Route
          path="/account/edit"
          element={<EditProfile />}
        />

        <Route
          path="/account/orders"
          element={<MyOrders />}
        />

        <Route
          path="/account/orders/:id"
          element={<OrderDetails />}
        />

        <Route path="/checkout" element={<Navigate to="/cart" replace />} />

        <Route
          path="/order-success"
          element={<OrderSuccess />}
        />


      </Route>

      {/* ================= ADMIN ================= */}

      <Route element={<AdminRoute />}>

        <Route
          path="/admin"
          element={<AdminLayout />}
        >

          <Route
            index
            element={<Dashboard />}
          />

          <Route
            path="products"
            element={<Products />}
          />

          <Route
            path="products/add"
            element={<AddProduct />}
          />

          <Route
            path="products/edit/:id"
            element={<EditProduct />}
          />

          <Route
            path="packs"
            element={<Packs />}
          />

          <Route
            path="packs/add"
            element={<AddPack />}
          />

          <Route
            path="packs/edit/:id"
            element={<EditPack />}
          />

          <Route
            path="categories"
            element={<Categories />}
          />

          <Route
            path="categories/add"
            element={<AddCategory />}
          />

          <Route
            path="categories/edit/:id"
            element={<EditCategory />}
          />

          <Route
            path="subcategories"
            element={<SubCategories />}
          />

          <Route
            path="subcategories/add"
            element={<AddSubCategory />}
          />

          <Route
            path="subcategories/edit/:id"
            element={<EditSubCategory />}
          />

          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetails />} />
          <Route path="clients" element={<Clients />} />
          <Route path="settings" element={<Settings />} />
          <Route path="qr-code" element={<QrCodePage />} />
          <Route path="tracking" element={<Tracking />} />

        </Route>

      </Route>
            {/* ================= 404 ================= */}

      <Route
        path="*"
        element={<NotFoundPage />}
      />

      </Routes>
    </Suspense>
  );
}

export default function App() {
  const location = useLocation();
  const [introVisible, setIntroVisible] = useState(() =>
    shouldPlayHomeIntro(window.location.pathname)
  );
  const [logoAnimationStarted, setLogoAnimationStarted] = useState(
    () => !shouldPlayHomeIntro(window.location.pathname)
  );

  useLayoutEffect(() => {
    if (location.pathname === "/" && shouldPlayHomeIntro(location.pathname)) {
      setIntroVisible(true);
    }
  }, [location.pathname]);

  const finishIntro = useCallback(() => {
    setIntroVisible(false);
    setLogoAnimationStarted(true);
  }, []);

  return (
    <AnalyticsProvider>
      <QueryClientProvider client={queryClient}>
        <CartProvider>
          <>
            <div id="site-shell" className="min-h-screen flex flex-col bg-velora-cream">
              <ScrollToTop />

              <AppRoutes
                introActive={introVisible}
                logoAnimationStarted={logoAnimationStarted}
              />

              <CookieConsent />

              <Toaster
                position="bottom-left"
                toastOptions={{
                  duration: 3000,
                  style: {
                    background: "#FFFFFF",
                    color: "#111111",
                    border: "1px solid #E7DED2",
                    borderRadius: "4px",
                    padding: "18px 20px",
                    fontSize: "14px",
                    fontWeight: "500",
                    boxShadow: "0 18px 45px rgba(17,17,17,.08)",
                  },

                  success: {
                    iconTheme: {
                      primary: "#C89B5A",
                      secondary: "#fff",
                    },
                  },

                  error: {
                    iconTheme: {
                      primary: "#dc2626",
                      secondary: "#fff",
                    },
                  },
                }}
              />
            </div>
            {introVisible && <IntroAnimation onFinish={finishIntro} />}
          </>
        </CartProvider>
      </QueryClientProvider>
    </AnalyticsProvider>
  );
}
