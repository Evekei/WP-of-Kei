// From Tiptap UI Components (MIT). See LICENSE.
import * as React from "react";
export function useMenuNavigation({
  editor,
  containerRef,
  query,
  items,
  onSelect,
  onClose,
  orientation = "vertical",
  autoSelectFirstItem = true
}) {
  const [selectedIndex, setSelectedIndex] = React.useState(
    autoSelectFirstItem ? 0 : -1
  );
  React.useEffect(() => {
    const handleKeyboardNavigation = (event) => {
      if (!items.length) return false;
      if (!editor && orientation === "horizontal") {
        const index = items.indexOf(event.target);
        if (index < 0 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return false;
        event.preventDefault();
        const step = event.key === "ArrowRight" ? 1 : -1;
        items[(index + step + items.length) % items.length].focus();
        return true;
      }
      const moveNext = () => setSelectedIndex((currentIndex) => {
        if (currentIndex === -1) return 0;
        return (currentIndex + 1) % items.length;
      });
      const movePrev = () => setSelectedIndex((currentIndex) => {
        if (currentIndex === -1) return items.length - 1;
        return (currentIndex - 1 + items.length) % items.length;
      });
      switch (event.key) {
        case "ArrowUp": {
          if (orientation === "horizontal") return false;
          event.preventDefault();
          movePrev();
          return true;
        }
        case "ArrowDown": {
          if (orientation === "horizontal") return false;
          event.preventDefault();
          moveNext();
          return true;
        }
        case "ArrowLeft": {
          if (orientation === "vertical") return false;
          event.preventDefault();
          movePrev();
          return true;
        }
        case "ArrowRight": {
          if (orientation === "vertical") return false;
          event.preventDefault();
          moveNext();
          return true;
        }
        case "Tab": {
          event.preventDefault();
          if (event.shiftKey) {
            movePrev();
          } else {
            moveNext();
          }
          return true;
        }
        case "Home": {
          event.preventDefault();
          setSelectedIndex(0);
          return true;
        }
        case "End": {
          event.preventDefault();
          setSelectedIndex(items.length - 1);
          return true;
        }
        case "Enter": {
          if (event.isComposing) return false;
          event.preventDefault();
          if (selectedIndex !== -1 && items[selectedIndex]) {
            onSelect?.(items[selectedIndex]);
          }
          return true;
        }
        case "Escape": {
          event.preventDefault();
          onClose?.();
          return true;
        }
        default:
          return false;
      }
    };
    let targetElement = null;
    if (editor) {
      targetElement = editor.view.dom;
    } else if (containerRef?.current) {
      targetElement = containerRef.current;
    }
    if (targetElement) {
      targetElement.addEventListener("keydown", handleKeyboardNavigation, true);
      return () => {
        targetElement?.removeEventListener(
          "keydown",
          handleKeyboardNavigation,
          true
        );
      };
    }
    return void 0;
  }, [
    editor,
    containerRef,
    items,
    selectedIndex,
    onSelect,
    onClose,
    orientation
  ]);
  React.useEffect(() => {
    if (query) {
      setSelectedIndex(autoSelectFirstItem ? 0 : -1);
    }
  }, [query, autoSelectFirstItem]);
  return {
    selectedIndex: items.length ? selectedIndex : void 0,
    setSelectedIndex
  };
}
