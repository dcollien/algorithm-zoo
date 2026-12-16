import type { ReactNode } from "react";
import {
  Button as AriaButton,
  ToggleButton as AriaToggleButton,
  type ButtonProps as AriaButtonProps,
  type ToggleButtonProps as AriaToggleButtonProps,
} from "react-aria-components";

type Variant = "default" | "primary" | "icon" | "large-icon";

const classFor = (variant: Variant, className?: string) =>
  ["az-button", variant !== "default" && `is-${variant}`, className]
    .filter(Boolean)
    .join(" ");

export interface ButtonProps extends Omit<AriaButtonProps, "className"> {
  variant?: Variant;
  className?: string;
  children?: ReactNode;
}

export const Button = ({
  variant = "default",
  className,
  ...props
}: ButtonProps) => (
  <AriaButton {...props} className={classFor(variant, className)} />
);

export interface ToggleButtonProps extends Omit<
  AriaToggleButtonProps,
  "className"
> {
  variant?: Variant;
  className?: string;
  children?: ReactNode;
}

export const ToggleButton = ({
  variant = "default",
  className,
  ...props
}: ToggleButtonProps) => (
  <AriaToggleButton {...props} className={classFor(variant, className)} />
);
