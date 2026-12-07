"use client";;
import { MotionConfig } from "motion/react";
import { ShapeProvider } from "@/lib/shape-context";
import { SizeProvider } from "@/lib/size-context";
import { IconProvider } from "@/lib/icon-context";

export function FluidProvider({
  children,
  shape = "rounded",
  size = "default",
  icons
}) {
  return (
    <MotionConfig reducedMotion="user">
      <ShapeProvider defaultShape={shape}>
        <SizeProvider defaultSize={size}>
          <IconProvider icons={icons}>{children}</IconProvider>
        </SizeProvider>
      </ShapeProvider>
    </MotionConfig>
  );
}
