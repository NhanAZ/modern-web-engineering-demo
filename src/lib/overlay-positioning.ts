export const DEFAULT_OVERLAY_VIEWPORT_CLEARANCE = 12;
// Fractional popup dimensions can leave the rendered box slightly short of the requested collision padding.
export const DEFAULT_OVERLAY_COLLISION_PADDING = 12.5;

export const DEFAULT_OVERLAY_COLLISION_PROPS = {
  avoidCollisions: true,
  collisionPadding: DEFAULT_OVERLAY_COLLISION_PADDING,
} as const;
