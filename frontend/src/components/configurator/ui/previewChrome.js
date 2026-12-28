// Match the showroom floor at the bottom of the visible preview without
// resizing the vehicle or moving its existing masks. Legacy assets stay neutral.
export function previewFloorStyle(cityCar, cropped = false) {
  return {
    background: cityCar
      ? (cropped
        ? 'linear-gradient(90deg, #aaa4a0, #b6ada9 48%, #aaa29e)'
        : 'linear-gradient(90deg, #a59f9b, #b0a8a4 48%, #a79f9b)')
      : '#e8e7e5',
  };
}

export const PREVIEW_TOOL_DIVIDER = 'mx-3 border-t border-[#282522]/[0.35]';
export const PREVIEW_TOOL_BUTTON = 'rounded-lg border border-[#282522]/25 bg-transparent text-[#282522] transition hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#282522]';
