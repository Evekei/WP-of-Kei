// From Tiptap UI Components (MIT). See LICENSE.
import * as React from "react";
import { Separator } from "./separator.jsx";
const cn = (...classes) => classes.filter(Boolean).join(" ");
import { useMenuNavigation } from "./use-menu-navigation.js";
import { useComposedRef } from "./use-composed-ref.js";
const useToolbarNavigation = (toolbarRef) => {
  const [items, setItems] = React.useState([]);
  const collectItems = React.useCallback(() => {
    if (!toolbarRef.current) return [];
    return Array.from(
      toolbarRef.current.querySelectorAll(
        'button:not([disabled]), [role="button"]:not([disabled]), [tabindex="0"]:not([disabled])'
      )
    );
  }, [toolbarRef]);
  React.useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const updateItems = () => setItems(collectItems());
    updateItems();
    const observer = new MutationObserver(updateItems);
    observer.observe(toolbar, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [collectItems, toolbarRef]);
  const { selectedIndex } = useMenuNavigation({
    containerRef: toolbarRef,
    items,
    orientation: "horizontal",
    onSelect: (el) => el.click(),
    autoSelectFirstItem: false
  });
  React.useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const handleFocus = (e) => {
      const target = e.target;
      if (toolbar.contains(target))
        target.setAttribute("data-focus-visible", "true");
    };
    const handleBlur = (e) => {
      const target = e.target;
      if (toolbar.contains(target)) target.removeAttribute("data-focus-visible");
    };
    toolbar.addEventListener("focus", handleFocus, true);
    toolbar.addEventListener("blur", handleBlur, true);
    return () => {
      toolbar.removeEventListener("focus", handleFocus, true);
      toolbar.removeEventListener("blur", handleBlur, true);
    };
  }, [toolbarRef]);
  React.useEffect(() => {
    if (selectedIndex !== void 0 && items[selectedIndex]) {
      items[selectedIndex].focus();
    }
  }, [selectedIndex, items]);
};
export const Toolbar = React.forwardRef(
  ({ children, className, variant = "fixed", ...props }, ref) => {
    const toolbarRef = React.useRef(null);
    const composedRef = useComposedRef(toolbarRef, ref);
    useToolbarNavigation(toolbarRef);
    return <div
      ref={composedRef}
      role="toolbar"
      aria-label="toolbar"
      data-variant={variant}
      className={cn("tiptap-toolbar", className)}
      {...props}
    >
        {children}
      </div>;
  }
);
Toolbar.displayName = "Toolbar";
export const ToolbarGroup = React.forwardRef(
  ({ children, className, ...props }, ref) => <div
    ref={ref}
    role="group"
    className={cn("tiptap-toolbar-group", className)}
    {...props}
  >
      {children}
    </div>
);
ToolbarGroup.displayName = "ToolbarGroup";
export const ToolbarSeparator = React.forwardRef(
  ({ ...props }, ref) => <Separator ref={ref} orientation="vertical" decorative {...props} />
);
ToolbarSeparator.displayName = "ToolbarSeparator";
