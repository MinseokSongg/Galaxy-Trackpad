import type { AppTab } from '../types/bridge';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenPairing: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'mousepad', label: '트랙패드' },
  { id: 'win11', label: 'Win11 실행 파일' },
  { id: 'android', label: 'Android 앱' },
];

export function TopBar({ activeTab, onSelectTab, onOpenPairing }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('mousepad')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          BookPen Bridge
        </button>

        <nav aria-label="주요 메뉴" className="hidden md:flex items-center gap-6 h-full">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenPairing}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            기기 연결
          </button>
        </div>
      </div>

      <nav
        aria-label="모바일 메뉴"
        className="md:hidden border-t border-slate-100 bg-white px-2 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'text-blue-700' : 'text-slate-600'
              }`}
            >
              {item.label}
              {isActive && (
                <span aria-hidden="true" className="absolute bottom-0 left-2 right-2 h-0.5 bg-blue-700" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
