import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import CartProvider from "@/components/cart/CartProvider";
import AffiliateTracker from "@/components/layout/AffiliateTracker";

export default function StoreLayout({ children }) {
  return (
    <CartProvider>
      <AffiliateTracker />
      <Navbar />
      <main className="min-w-0">{children}</main>
      <Footer />
      <MobileBottomNav />
    </CartProvider>
  );
}
