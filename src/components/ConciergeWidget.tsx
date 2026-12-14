import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Languages, Mic, MessageCircle, Send, ShoppingBag, Volume2, VolumeX, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { Product } from '../types';
import { inr, parseIntent, searchProducts, suggestSize } from '../lib/concierge/intent';
import { estimateDelivery } from '../lib/concierge/delivery';
import { findPage, pageFromHash, pageLink, productFromHash, productLink, sectionProducts, subPages, PAGES, type Page } from '../lib/concierge/pages';
import { parseOrdinal, parseScroll, wantsToBuy } from '../lib/concierge/commands';
import { fileToDataUrl, identifyProduct } from '../lib/concierge/vision';
import { listenOnce, recordOnce, speak, stopSpeaking, voiceInputSupported, voiceOutputSupported, type VoiceLang } from '../lib/concierge/voice';

export const PRODUCT_DRAG_TYPE = 'application/x-titaan-product';
export const PRODUCT_DRAG_EVENT = 'titaan:product-drag';

type Chip = { label: string; send: string };
type Msg = {
  id: number;
  role: 'bot' | 'user';
  text?: string;
  image?: string;
  products?: Product[];
  sizePick?: Product;
  chips?: Chip[];
  cartCta?: boolean;
  links?: boolean;
  productLinks?: boolean;
};

const START_CHIPS: Chip[] = [
  { label: 'All page links', send: 'all links' },
  { label: 'Show bestsellers', send: 'show bestsellers' },
  { label: 'Loafers under ₹3000', send: 'loafers under 3000' },
  { label: 'Check delivery', send: 'check delivery' },
  { label: 'Suggest my size', send: 'suggest my size' },
];

let msgId = 0;

export const ConciergeWidget: React.FC = () => {
  const {
    products, cartCount, cartFinalTotal, cartSubtotal, freeShippingThreshold, deliveryFee,
    addToCart, setActiveProductDetail, setIsCartOpen, setIsCheckoutOpen, setIsWishlistOpen,
    setIsTrackOrderOpen, setIsStoreLocatorOpen, setIsSizeGuideOpen, updateFilter, addToast,
    setIsAuthModalOpen, resetFilters, activeProductDetail,
  } = useShop();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<VoiceLang>('en-IN');
  const [speakReplies, setSpeakReplies] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const focusRef = useRef<Product | null>(null);
  const awaitingRef = useRef<'size' | 'pincode' | null>(null);
  const stopListenRef = useRef<(() => void) | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<Product[]>([]); // products last listed, so "the second one" means something
  const fileRef = useRef<HTMLInputElement>(null);
  const speakRef = useRef(speakReplies);
  speakRef.current = speakReplies;
  const langRef = useRef(lang);
  langRef.current = lang;

  const push = useCallback((m: Omit<Msg, 'id'>) => {
    if (m.products?.length) shownRef.current = m.products;
    setMessages((prev) => [...prev, { ...m, id: ++msgId }]);
  }, []);

  const say = useCallback((text: string, extra: Partial<Msg> = {}) => {
    push({ role: 'bot', text, ...extra });
    if (speakRef.current) speak(text, langRef.current);
  }, [push]);

  // Greeting, shown once the first time the panel opens.
  useEffect(() => {
    if (open && messages.length === 0) {
      say("Hi, I'm your Titaan concierge. Ask about any shoe, drag a product card here, tap + to upload a photo, or tap the mic and talk to me.", { chips: START_CHIPS });
    }
  }, [open, messages.length, say]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages, busy]);

  // Dragging any product card opens the widget so it can be dropped in.
  useEffect(() => {
    const onDrag = () => setOpen(true);
    window.addEventListener(PRODUCT_DRAG_EVENT, onDrag);
    return () => window.removeEventListener(PRODUCT_DRAG_EVENT, onDrag);
  }, []);

  useEffect(() => () => { stopListenRef.current?.(); stopSpeaking(); }, []);

  const byId = useCallback((id: string) => products.find((p) => p.id === id), [products]);

  const productLine = (p: Product) =>
    `${p.title} is ${inr(p.price)} (MRP ${inr(p.originalPrice)}, ${p.discountPercentage}% off).`;

  const focusProduct = useCallback((p: Product, announce = true) => {
    focusRef.current = p;
    if (announce) {
      say(`${productLine(p)} Sizes: UK ${p.sizes.join(', ')}. Want me to add it to your cart?`, {
        products: [p],
        chips: [{ label: 'Add to cart', send: 'add to cart' }, { label: 'Suggest my size', send: 'suggest my size' }, { label: 'Check delivery', send: 'check delivery' }],
      });
    }
  }, [say]);

  const doAdd = useCallback((p: Product, size: string) => {
    const color = p.colors[0]?.name || 'Standard';
    const real = p.sizes.find((s) => String(s) === size);
    if (real === undefined) { say(`UK ${size} isn't available for this one. Available: UK ${p.sizes.join(', ')}.`, { sizePick: p }); return; }
    addToCart(p, real, color, 1);
    focusRef.current = p;
    const remaining = Math.max(0, freeShippingThreshold - (cartSubtotal + p.price));
    say(`Added ${p.title} (UK ${size}) to your cart. ${remaining > 0 ? `Add ${inr(remaining)} more for free shipping.` : 'You have free shipping.'}`, {
      cartCta: true,
      chips: [{ label: 'Check delivery', send: 'check delivery' }, { label: 'Keep shopping', send: 'show bestsellers' }],
    });
  }, [addToCart, say, freeShippingThreshold, cartSubtotal]);

  // Open one section: close whatever is on top, apply its filter, then open the popup or scroll to it.
  const openPage = (page: Page) => {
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
    setTimeout(() => {
      if (page.anchor === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
      else document.getElementById(page.anchor!)?.scrollIntoView({ behavior: 'smooth' });
    }, 150);
  };
  const openPageRef = useRef(openPage);
  openPageRef.current = openPage;

  // Links work on their own: opening, pasting or going back to /#/women opens that section.
  useEffect(() => {
    const apply = () => {
      const product = productFromHash(window.location.hash, products);
      if (product) { setActiveProductDetail(product); return; }
      const p = pageFromHash(window.location.hash);
      if (p) openPageRef.current(p);
    };
    apply();
    window.addEventListener('hashchange', apply);
    window.addEventListener('popstate', apply);
    return () => { window.removeEventListener('hashchange', apply); window.removeEventListener('popstate', apply); };
  }, []);

  // Whatever the shopper opened by hand is what "this one" means.
  useEffect(() => { if (activeProductDetail) focusRef.current = activeProductDetail; }, [activeProductDetail]);

  const goTo = useCallback((page: Page) => {
    awaitingRef.current = null;
    if (page.overlay === 'checkout' && cartCount === 0) {
      say('Your cart is empty. Tell me what you want and I will add it.', { chips: START_CHIPS });
      return;
    }
    window.history.pushState(null, '', pageLink(page));
    openPageRef.current(page);
    if (page.overlay || page.anchor === 'newsletter' || page.anchor === 'titaan-footer' || page.anchor === 'top') {
      say(`Opening ${page.label}.`);
      return;
    }
    const list = sectionProducts(products, page);
    focusRef.current = null;
    if (!list.length) {
      say(`${page.label} is open, but it has no products right now.`, { chips: START_CHIPS });
      return;
    }
    const top = list.slice(0, 3);
    say(`${page.label} is open with ${list.length} item${list.length > 1 ? 's' : ''}. My suggestion: ${top[0].title} at ${inr(top[0].price)}. Say "scroll down" to see more, or tell me which one you want, like "first one".`, {
      products: top,
      chips: [{ label: 'Scroll down', send: 'scroll down' }, { label: 'Scroll up', send: 'scroll up' }, { label: 'Product links', send: 'product links' }],
    });
  }, [say, cartCount, products]);

  const handleText = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text) return;
    push({ role: 'user', text });
    const awaiting = awaitingRef.current;

    // Bare number while we asked for a size.
    if (awaiting === 'size' && /^\d{1,2}(\.5)?$/.test(text) && focusRef.current) {
      awaitingRef.current = null;
      const s = suggestSize(focusRef.current, { size: text });
      say(`${s?.note ?? ''} Want me to add UK ${s?.size ?? text} to your cart?`, {
        chips: [{ label: `Add UK ${s?.size ?? text}`, send: `add to cart size ${s?.size ?? text}` }],
      });
      return;
    }

    const scroll = parseScroll(text);
    if (scroll) {
      window.scrollBy({ top: (scroll === 'down' ? 1 : -1) * window.innerHeight * 0.7, behavior: 'smooth' });
      say(scroll === 'down' ? 'Scrolling down. Tell me when you see one you like.' : 'Scrolling up.');
      return;
    }
    if (/product links?|प्रोडक्ट लिंक/i.test(text)) {
      say('Here is a link for every product.', { productLinks: true });
      return;
    }
    const ordinal = parseOrdinal(text);
    const picked = ordinal === undefined ? undefined : shownRef.current[ordinal];
    if (picked) focusRef.current = picked;

    if (/\blinks?\b|लिंक/i.test(text)) {
      say('Here is every section. Tap one, or say its name.', { links: true });
      return;
    }
    const page = findPage(text);
    if (page) { goTo(page); return; }

    let intent = parseIntent(text);
    if (wantsToBuy(text) && intent.type !== 'checkout') {
      const size = text.match(/(?:size|uk|साइज़?)\s*(\d{1,2}(?:\.5)?)/i)?.[1];
      intent = { type: 'add_to_cart', size };
    }
    const focus = focusRef.current;

    // "the second one" on its own: show that product.
    if (picked && intent.type === 'search') { focusProduct(picked); return; }

    switch (intent.type) {
      case 'greet':
        say('Hello! What are you shopping for today?', { chips: START_CHIPS });
        return;
      case 'help':
        say('I can find shoes, tell you prices, suggest a size, add to cart, check delivery by pincode, open your cart or checkout, and recognise a photo you upload.', { chips: START_CHIPS });
        return;
      case 'delivery': {
        if (!intent.pincode) {
          awaitingRef.current = 'pincode';
          say('Sure. Tell me your 6-digit pincode.');
          return;
        }
        awaitingRef.current = null;
        const est = estimateDelivery(intent.pincode);
        if (!est) { say("That pincode doesn't look right. It should be 6 digits."); return; }
        const fee = cartSubtotal >= freeShippingThreshold || cartCount === 0 ? 'Shipping is free over ' + inr(freeShippingThreshold) + '.' : `Shipping is ${inr(deliveryFee)} on this order.`;
        say(`Delivery to ${intent.pincode} (${est.zone}) in about ${est.days} days, by ${est.dateLabel}. ${fee}`);
        return;
      }
      case 'checkout':
        if (cartCount === 0) { say('Your cart is empty. Tell me what you want and I will add it.', { chips: START_CHIPS }); return; }
        say(`Opening checkout for ${cartCount} item${cartCount > 1 ? 's' : ''}, total ${inr(cartFinalTotal)}.`);
        setIsCartOpen(false);
        setIsCheckoutOpen(true);
        return;
      case 'open_cart':
        say(cartCount ? `You have ${cartCount} item${cartCount > 1 ? 's' : ''}, total ${inr(cartFinalTotal)}.` : 'Your cart is empty.', cartCount ? { cartCta: true } : { chips: START_CHIPS });
        setIsCartOpen(true);
        return;
      case 'wishlist': say('Opening your wishlist.'); setIsWishlistOpen(true); return;
      case 'track': say('Opening order tracking.'); setIsTrackOrderOpen(true); return;
      case 'stores': say('Opening the store locator.'); setIsStoreLocatorOpen(true); return;
      case 'size_guide': say('Opening the size guide.'); setIsSizeGuideOpen(true); return;
      case 'price': {
        const found = focus && !searchProducts(products, text, 1).length ? [focus] : searchProducts(products, text, 4);
        if (!found.length) { say('Which shoe? Tell me the style or drag a product card here.', { chips: START_CHIPS }); return; }
        if (found.length === 1) { focusProduct(found[0]); return; }
        say(found.map((p) => `${p.title}: ${inr(p.price)}`).join('. '), { products: found });
        return;
      }
      case 'size_help': {
        const target = focus ?? searchProducts(products, text, 1)[0];
        if (!target) { say('Which shoe is it for? Drag one here or tell me the style.'); return; }
        focusRef.current = target;
        const s = suggestSize(target, intent);
        if (!s) {
          awaitingRef.current = 'size';
          say('Tell me your usual UK size, or your foot length in cm (for example "26 cm"), and I will pick the closest size.', { sizePick: target });
          return;
        }
        awaitingRef.current = null;
        say(`${s.note} Want me to add UK ${s.size} to your cart? Fit varies by style, so check the size guide if you are between sizes.`, {
          chips: [{ label: `Add UK ${s.size}`, send: `add to cart size ${s.size}` }, { label: 'Size guide', send: 'size guide' }],
        });
        return;
      }
      case 'add_to_cart': {
        const target = focus ?? searchProducts(products, text, 1)[0];
        if (!target) {
          say('Which one should I add? Say "first one" or "second one", or tap Add to cart on it.', shownRef.current.length ? { products: shownRef.current.slice(0, 3) } : { chips: START_CHIPS });
          return;
        }
        focusRef.current = target;
        if (intent.size) { doAdd(target, intent.size); return; }
        if (target.sizes.length === 1) { doAdd(target, String(target.sizes[0])); return; }
        awaitingRef.current = 'size';
        say(`Which size for ${target.title}?`, { sizePick: target });
        return;
      }
      default: {
        const q = /bestsell/i.test(text) ? '' : text;
        const found = q
          ? searchProducts(products, q, 4)
          : products.filter((p) => p.isBestseller && p.inStock).slice(0, 4);
        if (!found.length) {
          say("I couldn't find a match. Try a style like loafers, sneakers or heels, add a budget, or upload a photo.", { chips: START_CHIPS });
          return;
        }
        focusRef.current = found[0];
        say(`Here ${found.length === 1 ? 'is' : 'are'} ${found.length} pick${found.length > 1 ? 's' : ''}. Tap one for details, or drag it to me.`, {
          products: found,
          chips: q ? [{ label: 'Show these on the page', send: `__filter__${q}` }] : undefined,
        });
      }
    }
  }, [push, say, products, cartCount, cartFinalTotal, cartSubtotal, freeShippingThreshold, deliveryFee,
      setIsCartOpen, setIsCheckoutOpen, setIsWishlistOpen, setIsTrackOrderOpen, setIsStoreLocatorOpen,
      setIsSizeGuideOpen, focusProduct, doAdd, goTo]);

  const send = useCallback((text: string, viaVoice = false) => {
    if (text.startsWith('__filter__')) {
      const q = text.slice('__filter__'.length);
      updateFilter('searchQuery', q);
      setOpen(false);
      setTimeout(() => document.getElementById('product-catalogue-container')?.scrollIntoView({ behavior: 'smooth' }), 150);
      addToast(`Showing results for "${q}"`, 'info');
      return;
    }
    if (viaVoice) setSpeakReplies(true);
    handleText(text);
  }, [handleText, updateFilter, addToast]);

  const handleImage = useCallback(async (file: File) => {
    setBusy(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      push({ role: 'user', image: dataUrl, text: 'What is this shoe?' });
      const result = await identifyProduct(dataUrl, products);
      const matches = result.productIds.map(byId).filter(Boolean) as Product[];
      if (!matches.length) {
        say(`I couldn't match that photo to anything we sell. ${result.description || 'Try a clearer photo of a single shoe.'}`, { chips: START_CHIPS });
      } else {
        focusRef.current = matches[0];
        const lead = result.source === 'ai'
          ? `${result.description} Closest matches from our catalog:`
          : `${result.description} These are the closest by colour:`;
        say(`${lead} ${matches[0].title}, ${inr(matches[0].price)}.`, {
          products: matches,
          chips: [{ label: 'Add the first to cart', send: 'add to cart' }, { label: 'Suggest my size', send: 'suggest my size' }],
        });
      }
    } catch (e: any) {
      say(e?.message || "I couldn't read that image. Please try another one.");
    } finally {
      setBusy(false);
    }
  }, [products, byId, push, say]);

  const toggleMic = () => {
    if (listening) { stopListenRef.current?.(); return; }
    stopSpeaking();
    setListening(true);
    const handlers = {
      onFinal: (t: string) => { setInput(''); send(t, true); },
      onError: (m: string) => say(m),
      onEnd: () => { setListening(false); setInput(''); },
    };
    // Built-in recognition (Chrome/Edge) streams live text; otherwise record and transcribe on the server.
    stopListenRef.current = voiceInputSupported()
      ? listenOnce(lang, { ...handlers, onInterim: setInput })
      : recordOnce(lang, handlers);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const id = e.dataTransfer.getData(PRODUCT_DRAG_TYPE);
    if (id) {
      const p = byId(id);
      if (p) { push({ role: 'user', text: `Tell me about ${p.title}` }); focusProduct(p); }
      return;
    }
    const file = Array.from<File>(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file) void handleImage(file);
  };

  const renderProduct = (p: Product) => (
    <div
      key={p.id}
      draggable
      onDragStart={(e) => e.dataTransfer.setData(PRODUCT_DRAG_TYPE, p.id)}
      className="flex gap-2.5 bg-neutral-50 border border-neutral-200 rounded-xl p-2 text-left"
    >
      <img src={p.images[0]} alt={p.title} loading="lazy" className="w-16 h-16 rounded-lg object-cover shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-neutral-900 line-clamp-2">{p.title}</p>
        <p className="text-xs mt-0.5">
          <span className="font-extrabold text-neutral-900">{inr(p.price)}</span>{' '}
          <span className="text-neutral-400 line-through">{inr(p.originalPrice)}</span>{' '}
          <span className="text-red-600 font-bold">{p.discountPercentage}% off</span>
        </p>
        <div className="flex gap-1.5 mt-1.5">
          <button onClick={() => { focusRef.current = p; send(`add to cart ${p.title}`); }} className="text-[11px] font-bold bg-neutral-900 text-white rounded-md px-2 py-1 hover:bg-red-600 transition-colors">Add to cart</button>
          <button onClick={() => setActiveProductDetail(p)} className="text-[11px] font-bold border border-neutral-300 rounded-md px-2 py-1 hover:bg-neutral-100">Details</button>
          <a href={productLink(p)} className="text-[11px] font-bold px-1 py-1 text-neutral-500 underline hover:text-red-600">Link</a>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open Titaan concierge"
          className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 bg-neutral-900 text-white pl-4 pr-5 py-3 rounded-full shadow-2xl hover:bg-red-600 transition-colors"
        >
          <MessageCircle size={20} />
          <span className="text-sm font-bold">Ask Titaan</span>
          {cartCount > 0 && <span className="bg-red-600 text-[10px] font-black rounded-full px-1.5 py-0.5">{cartCount}</span>}
        </button>
      )}

      {open && (
        <section
          aria-label="Titaan concierge"
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOver(false); }}
          onDrop={onDrop}
          className="fixed bottom-4 right-4 z-[60] w-[calc(100vw-2rem)] sm:w-[400px] h-[min(660px,calc(100vh-2rem))] bg-white rounded-2xl shadow-2xl border border-neutral-200 flex flex-col overflow-hidden"
        >
          <header className="bg-neutral-900 text-white px-4 py-3 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold leading-tight">Titaan Concierge</p>
              <p className="text-[11px] text-neutral-400 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-400" /> Voice, photos and drag and drop</p>
            </div>
            <button onClick={() => setLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))} title="Voice language" aria-label={`Voice language ${lang === 'en-IN' ? 'English' : 'Hindi'}`} className="flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-md bg-white/10 hover:bg-white/20">
              <Languages size={13} />{lang === 'en-IN' ? 'EN' : 'हिं'}
            </button>
            {voiceOutputSupported() && (
              <button onClick={() => { if (speakReplies) stopSpeaking(); setSpeakReplies((v) => !v); }} aria-label={speakReplies ? 'Mute spoken replies' : 'Speak replies'} className="p-1.5 rounded-md hover:bg-white/10">
                {speakReplies ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            )}
            <button onClick={() => { stopSpeaking(); setOpen(false); }} aria-label="Close concierge" className="p-1.5 rounded-md hover:bg-white/10"><X size={18} /></button>
          </header>

          <div role="log" aria-live="polite" className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-white">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] space-y-2 ${m.role === 'user' ? 'items-end' : ''}`}>
                  {m.image && <img src={m.image} alt="Your upload" className="w-36 h-36 object-cover rounded-xl border border-neutral-200 ml-auto" />}
                  {m.text && (
                    <p className={`text-sm leading-snug px-3 py-2 rounded-2xl ${m.role === 'user' ? 'bg-neutral-900 text-white rounded-br-sm' : 'bg-neutral-100 text-neutral-900 rounded-bl-sm'}`}>{m.text}</p>
                  )}
                  {m.products?.map(renderProduct)}
                  {m.sizePick && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.sizePick.sizes.map((s) => (
                        <button key={String(s)} onClick={() => { push({ role: 'user', text: `Size ${s}` }); awaitingRef.current = null; doAdd(m.sizePick!, String(s)); }} className="text-xs font-bold border border-neutral-300 rounded-lg px-2.5 py-1.5 hover:border-red-600 hover:text-red-600">UK {s}</button>
                      ))}
                    </div>
                  )}
                  {m.cartCta && (
                    <div className="flex gap-2">
                      <button onClick={() => send('checkout')} className="flex-1 text-xs font-extrabold bg-red-600 text-white rounded-lg px-3 py-2 hover:bg-red-700 flex items-center justify-center gap-1.5"><ShoppingBag size={14} /> Go to billing</button>
                      <button onClick={() => setIsCartOpen(true)} className="text-xs font-bold border border-neutral-300 rounded-lg px-3 py-2 hover:bg-neutral-100">View cart</button>
                    </div>
                  )}
                  {m.links && (
                    <ul className="text-xs border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                      {[...PAGES, ...subPages(products)].map((p) => (
                        <li key={p.id}>
                          <a href={pageLink(p)} className="flex justify-between gap-3 px-3 py-1.5 hover:bg-neutral-100">
                            <span className="font-bold">{p.label}</span>
                            <span className="text-neutral-400 truncate">#/{p.id}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.productLinks && (
                    <ul className="text-xs border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                      {products.map((p) => (
                        <li key={p.id}>
                          <a href={productLink(p)} className="flex justify-between gap-3 px-3 py-1.5 hover:bg-neutral-100">
                            <span className="line-clamp-1">{p.title}</span>
                            <span className="font-bold shrink-0">{inr(p.price)}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.chips && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.chips.map((c) => (
                        <button key={c.label} onClick={() => send(c.send)} className="text-xs font-semibold border border-neutral-300 rounded-full px-3 py-1.5 hover:bg-neutral-900 hover:text-white hover:border-neutral-900 transition-colors">{c.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="text-xs text-neutral-500 px-1">Looking at your photo…</p>}
            <div ref={endRef} />
          </div>

          {dragOver && (
            <div className="absolute inset-0 bg-neutral-900/80 text-white flex items-center justify-center text-center p-6 pointer-events-none">
              <p className="text-base font-extrabold">Drop a product card or a shoe photo here</p>
            </div>
          )}

          <form
            onSubmit={(e) => { e.preventDefault(); const v = input; setInput(''); send(v); }}
            className="border-t border-neutral-200 p-2.5 flex items-center gap-1.5 bg-white"
          >
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImage(f); e.target.value = ''; }} />
            <button type="button" onClick={() => fileRef.current?.click()} aria-label="Upload a shoe photo" title="Upload a photo" className="p-2 rounded-full text-neutral-600 hover:bg-neutral-100"><ImagePlus size={20} /></button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? 'Listening…' : 'Ask about a shoe, price, size…'}
              aria-label="Message"
              className="flex-1 min-w-0 text-sm bg-neutral-100 rounded-full px-4 py-2.5 outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <button type="button" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Talk to the concierge'} title={listening ? 'Tap to stop' : 'Tap and speak'} className={`p-2 rounded-full ${listening ? 'bg-red-600 text-white animate-pulse' : 'text-neutral-600 hover:bg-neutral-100'}`}><Mic size={20} /></button>
            <button type="submit" disabled={!input.trim()} aria-label="Send" className="p-2 rounded-full bg-neutral-900 text-white disabled:opacity-30"><Send size={18} /></button>
          </form>
        </section>
      )}
    </>
  );
};
