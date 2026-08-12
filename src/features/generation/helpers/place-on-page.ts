export function placeFrameOnPage(frame: FrameNode): void {
  const page = figma.currentPage;
  page.appendChild(frame);

  const selected = page.selection[0];
  const x = selected?.x ?? 0;
  const y = (selected?.y ?? 0) + (selected?.height ?? 0) + 80;
  frame.x = x;
  frame.y = y;

  page.selection = [frame];
  figma.viewport.scrollAndZoomIntoView([frame]);
}
