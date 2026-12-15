import { useEffect } from "react";
import { motionAllowed } from "../lib/motion";

const SELECTOR = "[data-reveal]";

/**
 * Reveals any element marked data-reveal (or data-reveal="stagger" for a list whose children rise in turn)
 * once it scrolls into view, by setting data-in on it. Mounted once near the root; a MutationObserver picks up
 * elements that later pages render. With motion off it does nothing and the CSS shows everything as is.
 */
export function useAutoReveal(root: () => Element | null = () => document.body) {
  useEffect(() => {
    const el = root();
    if (!el || !motionAllowed()) return;
    document.documentElement.classList.add("motion-ok");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-in", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const seen = new WeakSet<Element>();
    const scan = (node: ParentNode) => {
      node.querySelectorAll(SELECTOR).forEach((t) => {
        if (seen.has(t) || t.hasAttribute("data-in")) return;
        seen.add(t);
        io.observe(t);
      });
    };
    scan(el);
    const mo = typeof MutationObserver === "function" ? new MutationObserver(() => scan(el)) : null;
    mo?.observe(el, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo?.disconnect();
      document.documentElement.classList.remove("motion-ok");
    };
    // root is read once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
