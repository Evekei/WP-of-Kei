// From Tiptap UI Components (MIT). See LICENSE.
import * as React from "react";
const cn = (...classes) => classes.filter(Boolean).join(" ");
export const Separator = React.forwardRef(
  ({ decorative, orientation = "vertical", className, ...divProps }, ref) => {
    const ariaOrientation = orientation === "vertical" ? orientation : void 0;
    const semanticProps = decorative ? { role: "none" } : { "aria-orientation": ariaOrientation, role: "separator" };
    return <div
      className={cn("tiptap-separator", className)}
      data-orientation={orientation}
      {...semanticProps}
      {...divProps}
      ref={ref}
    />;
  }
);
Separator.displayName = "Separator";
