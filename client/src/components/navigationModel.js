/** Pure navigation helpers shared by the top navigation and unit tests. */
export function findDropdownItem(items, label) {
  return items.find(
    (item) => item.label === label && Array.isArray(item.children) && item.children.length > 0
  ) ?? null;
}

export function getDropdownPosition({ rect, itemCount, viewportWidth, viewportHeight, menuWidth = 250, gap = 12 }) {
  const estimatedHeight = Math.min(itemCount * 42 + 18, Math.max(120, viewportHeight - gap * 2));
  const belowTop = rect.bottom + 8;
  const fitsBelow = belowTop + estimatedHeight <= viewportHeight - gap;
  const aboveTop = rect.top - estimatedHeight - 8;
  const top = fitsBelow ? belowTop : Math.max(gap, aboveTop);
  const maxLeft = Math.max(gap, viewportWidth - menuWidth - gap);
  const left = Math.min(Math.max(gap, rect.left), maxLeft);
  const maxHeight = Math.max(120, Math.min(estimatedHeight, viewportHeight - gap * 2));
  const safeTop = Math.min(Math.max(gap, top), Math.max(gap, viewportHeight - maxHeight - gap));
  return { top:safeTop, left, maxHeight };
}

/** Teachers see every top-level menu except Settings; Admins see all menus. */
export function getVisibleNavigationItems(items, role) {
  return role === 'admin' ? items : items.filter(item => item.id !== 'settings');
}
