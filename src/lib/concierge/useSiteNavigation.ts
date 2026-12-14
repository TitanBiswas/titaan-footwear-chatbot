import { useShop } from '../../context/ShopContext';
import type { Page } from './pages';

/** Open one section: close whatever is on top, apply its filter, then open the popup or scroll to it. */
export function useSiteNavigation() {
  const {
    cartCount, setActiveProductDetail, setIsCartOpen, setIsCheckoutOpen, setIsWishlistOpen,
    setIsTrackOrderOpen, setIsStoreLocatorOpen, setIsSizeGuideOpen, setIsAuthModalOpen,
    resetFilters, updateFilter, setQuickDealFilter,
  } = useShop();

  return (page: Page) => {
    setActiveProductDetail(null);
    setIsCartOpen(page.overlay === 'cart');
    setIsWishlistOpen(page.overlay === 'wishlist');
    setIsCheckoutOpen(page.overlay === 'checkout' && cartCount > 0);
    setIsTrackOrderOpen(page.overlay === 'track');
    setIsStoreLocatorOpen(page.overlay === 'stores');
    setIsSizeGuideOpen(page.overlay === 'size_guide');
    setIsAuthModalOpen(page.overlay === 'login');
    if (page.overlay) return;
    if (page.anchor !== 'newsletter' && page.anchor !== 'titaan-footer') resetFilters();
    if (page.gender) updateFilter('gender', [page.gender]);
    if (page.category) updateFilter('category', [page.category]);
    if (page.brand) updateFilter('brand', [page.brand]);
    if (page.sale) updateFilter('minDiscount', 40);
    if (page.deal) setQuickDealFilter(page.deal);
    setTimeout(() => {
      if (page.anchor === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
      else document.getElementById(page.anchor!)?.scrollIntoView({ behavior: 'smooth' });
    }, 150);
  };
}
