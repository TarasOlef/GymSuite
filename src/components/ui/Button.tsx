import React from "react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, ...props }, ref) => {
    const baseStyles = "inline-flex items-center justify-center font-semibold transition-all apple-ease active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none focus:outline-none";
    
    const variants = {
      primary: "bg-apple-blue text-white shiny-effect shadow-[0_4px_14px_0_rgba(0,122,255,0.39)] hover:shadow-[0_6px_20px_rgba(0,122,255,0.23)]",
      secondary: "bg-surface text-white border border-white-10 hover:bg-white/[0.05]",
      outline: "bg-transparent border border-white-10 text-white hover:bg-white/[0.03]",
      ghost: "bg-transparent text-apple-blue hover:bg-apple-blue/10",
    };

    const sizes = {
      sm: "h-9 px-4 rounded-cupertino-sm text-[14px]",
      md: "h-12 px-6 rounded-cupertino-sm text-[17px]",
      lg: "h-14 px-8 rounded-cupertino text-[19px]",
    };

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      // Trigger haptic feedback if available (Native PWA/Capacitor context)
      if (typeof window !== "undefined" && (window as any).navigator?.vibrate) {
        (window as any).navigator.vibrate(10);
      }
      props.onClick?.(e);
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        onClick={handleClick}
        {...props}
      >
        {isLoading ? (
          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button };
