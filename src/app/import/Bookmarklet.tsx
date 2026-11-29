"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Share2 } from "lucide-react";

/**
 * "Save to Hanyu" for desktop browsers: a bookmark that sends the selected text (or, without a
 * selection, nothing but the page title and address) to /import. On phones, installing the app
 * adds Hanyu to the share menu instead (share_target in the manifest).
 */
export function Bookmarklet() {
  const ref = useRef<HTMLAnchorElement>(null);
  const [code, setCode] = useState("");
  useEffect(() => {
    const origin = window.location.origin;
    const js = `javascript:(()=>{const s=String(getSelection()).trim().slice(0,8000);const u=${JSON.stringify(origin)}+'/import?'+new URLSearchParams({text:s,title:document.title.slice(0,80),url:location.href});window.open(u,'_blank')})()`;
    // React refuses javascript: URLs in markup, so the bookmark's address is set directly
    ref.current?.setAttribute("href", js);
    const t = setTimeout(() => setCode(js), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Share2 size={18} /> Save words from anywhere</h2>
      <div className="text-sm">
        <p><b>On your phone:</b> install Hanyu (browser menu → <i>Add to Home Screen</i> / <i>Install app</i>). It then appears in the Share menu: select text in WeChat, email or a web page, tap <i>Share</i> → <i>Hanyu Easy</i>, and it opens here ready to pick words. (Android and desktop Chrome/Edge; iPhone doesn&apos;t offer this for web apps, so copy and paste there.)</p>
        <p className="mt-2"><b>On a computer:</b> drag this button to your bookmarks bar. Select Chinese text on any page and click the bookmark.</p>
      </div>
      <a ref={ref} href="#" onClick={(e) => e.preventDefault()} className="btn inline-flex cursor-grab" draggable title="Drag me to your bookmarks bar">
        <Bookmark size={16} /> Save to Hanyu
      </a>
      {code && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">Can&apos;t drag? Copy the code into a new bookmark&apos;s address</summary>
          <textarea readOnly className="input mt-2 h-20 font-mono text-xs" value={code} onFocus={(e) => e.target.select()} aria-label="Bookmarklet code" />
        </details>
      )}
    </section>
  );
}
