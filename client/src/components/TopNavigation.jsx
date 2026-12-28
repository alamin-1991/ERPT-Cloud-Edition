import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { findDropdownItem, getDropdownPosition, getVisibleNavigationItems } from './navigationModel.js';
import {
  ChevronDown, LayoutDashboard, CalendarDays, BookOpen, Search,
  Settings, Upload, Files, DatabaseBackup
} from 'lucide-react';

const items = [
  { id:'dashboard', label:'Dashboard', icon:LayoutDashboard },
  { id:'calendar', label:'Takwim', icon:CalendarDays },
  { id:'bank', label:'Bank RPT', icon:BookOpen, children:[
    {id:'bank',label:'RPT Tersusun',icon:Files},
    {id:'import',label:'Import RPT',icon:Upload},
    {id:'analysis',label:'Analisis & Semakan Sumber',icon:Search}
  ]},
  { id:'settings', label:'Tetapan', icon:Settings, children:[
    {id:'settings',label:'Tetapan Sistem',icon:Settings},
    {id:'backup',label:'Backup & Data',icon:DatabaseBackup}
  ]}
];

const MENU_WIDTH = 250;
const VIEWPORT_GAP = 12;

export default function TopNavigation({ page, role = 'teacher', onNavigate }) {
  const [open, setOpen] = useState(null);
  const [position, setPosition] = useState(null);
  const triggerRefs = useRef({});
  const dropdownRef = useRef(null);

  // find() must return the complete menu item object, not its children array.
  const visibleItems = getVisibleNavigationItems(items, role);
  const openItem = findDropdownItem(visibleItems, open);

  const placeDropdown = () => {
    if (!open || !openItem) return;
    const trigger = triggerRefs.current[open];
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const nextPosition = getDropdownPosition({
      rect,
      itemCount: openItem.children.length,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      menuWidth: MENU_WIDTH,
      gap: VIEWPORT_GAP
    });
    setPosition(nextPosition);
  };

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }

    placeDropdown();
    const handleViewportChange = () => placeDropdown();
    window.addEventListener('resize', handleViewportChange);
    // Capture scroll from any scrolling ancestor, not only the window.
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = event => {
      const trigger = triggerRefs.current[open];
      if (trigger?.contains(event.target) || dropdownRef.current?.contains(event.target)) return;
      setOpen(null);
    };
    const handleKeyDown = event => {
      if (event.key === 'Escape') setOpen(null);
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <nav className="top-nav" aria-label="Menu utama">
        {visibleItems.map(item => {
          const Icon = item.icon;
          const active = item.id === page || (item.id === 'bank' && page === 'rpt-view') || item.children?.some(child => child.id === page);
          const expanded = open === item.label;

          return (
            <div className={`nav-item-wrap ${expanded ? 'is-open' : ''}`} key={item.label}>
              <button
                ref={item.children ? element => { triggerRefs.current[item.label] = element; } : undefined}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => {
                  if (item.children) {
                    setOpen(current => current === item.label ? null : item.label);
                  } else {
                    setOpen(null);
                    onNavigate(item.id);
                  }
                }}
                aria-haspopup={item.children ? 'menu' : undefined}
                aria-expanded={item.children ? expanded : undefined}
              >
                <Icon size={16} strokeWidth={1.9}/>
                <span>{item.label}</span>
                {item.children && <ChevronDown size={14} className={expanded ? 'chevron rotate' : 'chevron'}/>}
              </button>
            </div>
          );
        })}
      </nav>

      {openItem && position && createPortal(
        <div
          ref={dropdownRef}
          className="nav-dropdown-portal"
          role="menu"
          aria-label={`${openItem.label} submenu`}
          style={{
            position: 'fixed',
            top: `${position.top}px`,
            left: `${position.left}px`,
            zIndex: 2147483000,
            visibility: 'visible'
          }}
        >
          {openItem.children.map(child => {
            const ChildIcon = child.icon;
            return (
              <button
                key={`${child.id}-${child.label}`}
                type="button"
                role="menuitem"
                onClick={() => {
                  onNavigate(child.id);
                  setOpen(null);
                }}
                className={page === child.id || (child.id === 'bank' && page === 'rpt-view') ? 'selected' : ''}
              >
                <ChildIcon size={15}/>
                <span>{child.label}</span>
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </>
  );
}
