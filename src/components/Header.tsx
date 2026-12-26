import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type AppView = 'store' | 'track' | 'admin';

interface HeaderProps {
  activeView: AppView;
  cartCount: number;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenCart: () => void;
}

export function Header({ activeView, cartCount, onNavigate, onOpenCart }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F8F6]/95 backdrop-blur-sm border-b border-[#E2E0D9]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('store')}
          className="font-serif text-2xl font-medium tracking-tight text-[#181816] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          The Mara Tailor
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-8 text-sm text-[#5C5A54]"
        >
          <button
            type="button"
            onClick={() => handleNav('store', 'collection')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#181816] ${
              activeView === 'store' ? 'text-[#181816] font-medium' : ''
            }`}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => handleNav('store', 'craft')}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#181816]"
          >
            Craft
          </button>
          <button
            type="button"
            onClick={() => handleNav('track')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#181816] ${
              activeView === 'track' ? 'text-[#181816] font-medium underline underline-offset-4' : ''
            }`}
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#181816] ${
              activeView === 'admin' ? 'text-[#181816] font-medium underline underline-offset-4' : ''
            }`}
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="px-4 py-2 text-sm font-medium text-[#F8F8F6] bg-[#2E3B32] hover:bg-[#222C25] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            Bag ({cartCount})
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#181816] hover:bg-[#F0EEEA] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E2E0D9] bg-[#F8F8F6] px-5 py-4 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => handleNav('store', 'collection')}
            className="py-2.5 text-left text-sm text-[#181816] hover:bg-[#F0EEEA] px-2 transition-colors"
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => handleNav('store', 'craft')}
            className="py-2.5 text-left text-sm text-[#181816] hover:bg-[#F0EEEA] px-2 transition-colors"
          >
            Craft
          </button>
          <button
            type="button"
            onClick={() => handleNav('track')}
            className="py-2.5 text-left text-sm text-[#181816] hover:bg-[#F0EEEA] px-2 transition-colors"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="py-2.5 text-left text-sm text-[#181816] hover:bg-[#F0EEEA] px-2 transition-colors"
          >
            Admin
          </button>
        </nav>
      )}
    </header>
  );
}
