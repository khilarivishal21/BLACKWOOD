import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PlaneLanding,
  PlaneTakeoff,
  PlusCircle,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const RECEPTION_NAV = [
  { to: '/receptionist/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/receptionist/reservations', label: 'All Reservations', icon: CalendarCheck },
  { to: '/receptionist/walk-in', label: 'New Walk-in Booking', icon: PlusCircle },
  { to: '/receptionist/arrivals', label: "Today's Arrivals", icon: PlaneLanding },
  { to: '/receptionist/departures', label: "Today's Departures", icon: PlaneTakeoff },
  { to: '/receptionist/guests', label: 'Guest Management', icon: Users },
  { to: '/receptionist/rooms', label: 'Room Status', icon: BedDouble },
  { to: '/receptionist/check-in-out', label: 'Check-in / Check-out', icon: LogIn },
  { to: '/receptionist/payments', label: 'Payments and Receipts', icon: CreditCard },
  { to: '/receptionist/profile', label: 'My Profile', icon: UserCircle },
];

export default function ReceptionLayout() {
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
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-[#141416] border-r border-white/10 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="h-20 px-6 flex items-center justify-between border-b border-white/10">
            <Link to="/receptionist/dashboard">
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#C6A463] block">
                Front Desk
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

          <nav className="p-4 space-y-1">
            {RECEPTION_NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={linkClass}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-3">
            <p className="text-xs font-medium text-[#F8F6F2] truncate">{user?.fullName}</p>
            <p className="text-[11px] text-[#C6A463] uppercase tracking-wider">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider text-[#D6D1C7] hover:bg-white/5 hover:text-[#C6A463] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[#141416] border-b border-white/10 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-[#F8F6F2] p-1.5 cursor-pointer"
              aria-label="Open Reception Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#D6D1C7]">
              <CalendarClock className="w-4 h-4 text-[#C6A463]" />
              Reception Desk Operations
            </span>
          </div>
          <Link to="/" className="text-xs text-[#C6A463] hover:underline">
            Public Website &rarr;
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
