import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { keywordsFor, matchPage, pageFromHash, pageLink, productFromHash, productLink, subPages, PAGES } from '../lib/concierge/pages';
import { useSiteNavigation } from '../lib/concierge/useSiteNavigation';

/** Makes every `#/...` link work, and shows the full link and keyword map at `#/links`. */
export const SiteLinks: React.FC = () => {
  const { products, setActiveProductDetail } = useShop();
  const openPage = useSiteNavigation();
  const [showMap, setShowMap] = useState(false);
  const [sentence, setSentence] = useState('');

  const applyRef = useRef(() => {});
  applyRef.current = () => {
    const { hash } = window.location;
    setShowMap(hash === '#/links');
    const product = productFromHash(hash, products);
    if (product) { setActiveProductDetail(product); return; }
    const page = pageFromHash(hash);
    if (page) openPage(page);
  };

  useEffect(() => {
    const apply = () => applyRef.current();
    apply();
    window.addEventListener('hashchange', apply);
    window.addEventListener('popstate', apply);
    return () => { window.removeEventListener('hashchange', apply); window.removeEventListener('popstate', apply); };
  }, []);

  if (!showMap) return null;
  const match = sentence.trim() ? matchPage(sentence) : undefined;
  const close = () => { window.history.pushState(null, '', window.location.pathname); setShowMap(false); };

  return (
    <div className="fixed inset-0 z-[45] bg-white overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">Site links and keywords</h2>
          <button onClick={close} aria-label="Close" className="p-2 rounded-lg hover:bg-neutral-100"><X size={20} /></button>
        </div>

        <div className="space-y-1">
          <input value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="Test a sentence, e.g. mujhe women ki heels dikhao" aria-label="Test a sentence" className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2" />
          {sentence.trim() && (
            <p className="text-sm">{match ? <>Opens <a className="font-bold text-red-600 underline" href={pageLink(match)}>{match.label} (#/{match.id})</a></> : 'No section matched.'}</p>
          )}
        </div>

        <table className="w-full text-xs border border-neutral-200">
          <thead><tr className="bg-neutral-900 text-white text-left"><th className="p-2">Section</th><th className="p-2">Link</th><th className="p-2">Keywords</th></tr></thead>
          <tbody>
            {[...PAGES, ...subPages(products)].map((p) => (
              <tr key={p.id} className="border-t border-neutral-200 align-top">
                <td className="p-2 font-bold">{p.label}</td>
                <td className="p-2"><a className="text-red-600 underline" href={pageLink(p)}>#/{p.id}</a></td>
                <td className="p-2 text-neutral-600">{keywordsFor(p).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="text-base font-black">Product links</h3>
        <ul className="text-xs space-y-1">
          {products.map((p) => (
            <li key={p.id}><a className="text-red-600 underline" href={productLink(p)}>#/product/{p.id}</a> {p.title}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
