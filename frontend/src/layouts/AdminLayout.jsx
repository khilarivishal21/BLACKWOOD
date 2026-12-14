import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BedDouble,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCircle,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/rooms', label: 'Room Management', icon: BedDouble },
  { to: '/admin/bookings', label: 'Reservations', icon: CalendarCheck },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/receptionists', label: 'Receptionists', icon: UserCog },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/analytics', label: 'Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/profile', label: 'Profile', icon: UserCircle },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setSidebarOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors ${
      isActive
        ? 'bg-[#C6A463] text-[#0F0F10] font-semibold'
        : 'text-[#D6D1C7] hover:bg-white/5 hover:text-[#F8F6F2]'
    }`;

  return (
    <div className="min-h-screen bg-[#0F0F10] text-[#F8F6F2] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#141416] border-r border-white/10 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-20 px-6 flex items-center justify-between border-b border-white/10">
            <Link to="/admin/dashboard">
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#C6A463] block">
                Admin Suite
              </span>
              <span className="text-xl font-serif-display tracking-[0.16em] font-semibold">
                BLACKWOOD
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-[#D6D1C7] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={linkClass}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="block text-center border border-white/15 hover:border-[#C6A463] text-xs uppercase tracking-wider py-2 rounded-xl text-[#D6D1C7]"
          >
            Public Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 text-xs uppercase tracking-wider text-red-300 hover:bg-red-950/30 py-2 rounded-xl cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 bg-[#141416]/80 backdrop-blur-md border-b border-white/10 px-4 sm:px-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-[#F8F6F2] p-2 cursor-pointer"
            aria-label="Open Sidebar"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="hidden lg:block text-xs uppercase tracking-[0.2em] text-[#D6D1C7]/70">
            Enterprise Hospitality Operations
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#D6D1C7]">{user?.email}</span>
            <span className="bg-[#C6A463]/15 border border-[#C6A463]/40 text-[#C6A463] px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
