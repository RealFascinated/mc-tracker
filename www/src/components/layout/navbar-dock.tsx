import { cn } from "cnfast";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

const NavbarDockContext = createContext<HTMLElement | null>(null);

export const NavbarDockProvider = NavbarDockContext.Provider;

/** Navbar docking is skipped below this width; the header has no room there. */
const DOCK_MEDIA_QUERY = "(min-width: 768px)";
const DOCK_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const DOCK_DURATION_MS = 520;

type NavbarDockProps = {
  children: React.ReactNode;
  className?: string;
};

/**
 * Renders its children inline, and moves them into the app navbar once the
 * inline slot scrolls under the sticky header. The move is animated in both
 * directions (FLIP: measure before, re-parent, animate from the old position).
 */
export function NavbarDock({ children, className }: NavbarDockProps) {
  const target = useContext(NavbarDockContext);
  const slotRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const fromRect = useRef<DOMRect | null>(null);
  const dockedRef = useRef(false);
  const [docked, setDocked] = useState(false);
  const [slotHeight, setSlotHeight] = useState<number>();

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot || !target) {
      return;
    }
    const headerHeight =
      target.closest("header")?.getBoundingClientRect().height ?? 0;
    const media = window.matchMedia(DOCK_MEDIA_QUERY);

    const update = (next: boolean) => {
      if (next === dockedRef.current) {
        return;
      }
      const content = contentRef.current;
      if (content) {
        fromRect.current = content.getBoundingClientRect();
        if (next) {
          setSlotHeight(content.offsetHeight);
        }
      }
      dockedRef.current = next;
      setDocked(next);
    };

    let lastEntry: IntersectionObserverEntry | null = null;
    const evaluate = () => {
      if (!lastEntry) {
        return;
      }
      // Dock as soon as the slot starts sliding under the header.
      const tucked =
        lastEntry.intersectionRatio < 1 &&
        lastEntry.boundingClientRect.top < headerHeight;
      update(media.matches && tucked);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        lastEntry = entry;
        evaluate();
      },
      { rootMargin: `-${headerHeight}px 0px 0px 0px`, threshold: [0, 1] },
    );
    observer.observe(slot);
    media.addEventListener("change", evaluate);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", evaluate);
    };
  }, [target]);

  useLayoutEffect(() => {
    const from = fromRect.current;
    const content = contentRef.current;
    fromRect.current = null;
    if (!docked) {
      setSlotHeight(undefined);
    }
    if (
      !from ||
      !content ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const to = content.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    // Lift above the sticky header while flying between the two spots.
    content.style.position = "relative";
    content.style.zIndex = "40";
    const animation = content.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 0.85 },
        { transform: "translate(0, 0) scale(0.97)", opacity: 1, offset: 0.6 },
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
      ],
      { duration: DOCK_DURATION_MS, easing: DOCK_EASING },
    );
    const reset = () => {
      content.style.position = "";
      content.style.zIndex = "";
    };
    animation.onfinish = reset;
    animation.oncancel = reset;
    return () => animation.cancel();
  }, [docked]);

  const content = (
    <div ref={contentRef} className={cn("flex items-center gap-2", className)}>
      {children}
    </div>
  );

  return (
    <div ref={slotRef} style={{ minHeight: slotHeight }}>
      {docked && target ? createPortal(content, target) : content}
    </div>
  );
}
