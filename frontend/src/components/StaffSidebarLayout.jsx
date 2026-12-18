import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const ALL_NAV_ITEMS = [
  { key: 'reception', label: 'Reception Desk', to: '/reception', roles: ['RECEPTIONIST', 'ADMIN'] },
  { key: 'doctor', label: 'Doctor Console', to: '/doctor', roles: ['DOCTOR', 'ADMIN'] },
  { key: 'admin', label: 'Admin Panel', to: '/admin', roles: ['ADMIN'] },
  { key: 'patient', label: 'Patient View', to: '/patient', roles: ['PATIENT', 'RECEPTIONIST', 'DOCTOR', 'ADMIN'] },
  { key: 'tv', label: 'Waiting Room TV', to: '/tv', roles: ['PATIENT', 'RECEPTIONIST', 'DOCTOR', 'ADMIN'] },
];

export function StaffSidebarLayout({ activeKey, user, roleLabel, onLogout, children }) {
  const role = user?.role || 'PATIENT';
  const navItems = ALL_NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col md:flex-row">
      {/* Desktop Quiet Warm Sand Left Rail (232px) */}
      <aside className="hidden md:flex md:w-[232px] md:shrink-0 bg-[#f3f1ec] border-r border-[#e8e5df] px-4 py-7 flex-col justify-between sticky top-0 h-screen">
        <div className="flex flex-col gap-7">
          <div className="px-2">
            <BrandLogo />
          </div>
          <nav aria-label="Workspace Navigation" className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const active = item.key === activeKey;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-2.5 rounded-[10px] text-[13px] transition-colors ${
                    active
                      ? 'bg-white border border-[#e8e5df] text-[#1b4332] font-bold'
                      : 'text-[#5c5a55] font-medium hover:bg-white/60 hover:text-[#141413]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="bg-white border border-[#e8e5df] rounded-[10px] p-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#141413] truncate">{user?.fullName || 'Staff'}</p>
            <p className="font-mono text-[10px] font-bold text-[#1b4332] uppercase tracking-wide truncate mt-0.5">
              {roleLabel || role}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-[8px] text-[#8c8982] hover:bg-[#f3f1ec] hover:text-[#141413] transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="md:hidden bg-[#f3f1ec] border-b border-[#e8e5df] px-4 py-3 flex flex-col gap-3 sticky top-0 z-30">
        <div className="flex items-center justify-between gap-3">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold text-[#1b4332] bg-white border border-[#e8e5df] px-2.5 py-1 rounded-full">
              {roleLabel || role}
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="p-2 rounded-[8px] bg-white border border-[#e8e5df] text-[#5c5a55]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        <nav aria-label="Mobile Navigation" className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {navItems.map((item) => {
            const active = item.key === activeKey;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`px-3 py-1.5 rounded-full text-[12px] whitespace-nowrap ${
                  active
                    ? 'bg-[#1b4332] text-[#f8f7f4] font-semibold'
                    : 'bg-white border border-[#e8e5df] text-[#5c5a55] font-medium'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Spacious Single Main Content Area */}
      <main className="flex-1 min-w-0 px-5 sm:px-10 lg:px-12 py-8 max-w-[1220px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
