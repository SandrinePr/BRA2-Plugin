export function placeFramesOnPage(frames: FrameNode[], gap = 80): void {
  if (frames.length === 0) {
    return;
  }

  const page = figma.currentPage;
  for (const frame of frames) {
    page.appendChild(frame);
  }

  const selected = page.selection[0];
  const startX = selected?.x ?? 0;
  let y = (selected?.y ?? 0) + (selected?.height ?? 0) + gap;

  for (const frame of frames) {
    frame.x = startX;
    frame.y = y;
    y += frame.height + gap;
  }

  page.selection = frames;
  figma.viewport.scrollAndZoomIntoView(frames);
}

export function placeFramesHorizontally(frames: FrameNode[], gap = 48): void {
  if (frames.length === 0) {
    return;
  }

  const page = figma.currentPage;
  for (const frame of frames) {
    page.appendChild(frame);
  }

  const selected = page.selection[0];
  let x = selected?.x ?? 0;
  const y = (selected?.y ?? 0) + (selected?.height ?? 0) + gap;

  for (const frame of frames) {
    frame.x = x;
    frame.y = y;
    x += frame.width + gap;
  }

  page.selection = frames;
  figma.viewport.scrollAndZoomIntoView(frames);
}
