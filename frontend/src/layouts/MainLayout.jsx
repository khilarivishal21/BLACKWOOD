import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getRoleHomePath } from '../utils/roleRedirect';

export default function MainLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const roleHome = getRoleHomePath(user?.role);
  const roleNavLabel =
    user?.role === 'ADMIN'
      ? 'Admin Dashboard'
      : user?.role === 'RECEPTIONIST'
      ? 'Reception Dashboard'
      : 'My Stays';

  const handleLogout = async () => {
    setMobileOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  const navLinkClass = ({ isActive }) =>
    `text-xs uppercase tracking-[0.2em] transition-colors ${
      isActive ? 'text-[#C6A463]' : 'text-[#D6D1C7] hover:text-[#F8F6F2]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#0F0F10] text-[#F8F6F2]">
      <header className="sticky top-0 z-40 bg-[#0F0F10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link to="/" className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.35em] text-[#C6A463]">
              Luxury Hotel
            </span>
            <span className="text-2xl font-semibold tracking-[0.18em] font-serif-display text-[#F8F6F2]">
              BLACKWOOD
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/rooms" className={navLinkClass}>
              Rooms
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
            {isAuthenticated && (
              <NavLink to={roleHome} className={navLinkClass}>
                {roleNavLabel}
              </NavLink>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Link
                  to={roleHome}
                  className="inline-flex items-center gap-2 text-xs text-[#D6D1C7] hover:text-[#F8F6F2] border border-white/15 px-3.5 py-2 rounded-lg transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#C6A463]" />
                  <span>{user?.fullName?.split(' ')[0]}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#D6D1C7] hover:text-[#C6A463] px-2 py-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-xs uppercase tracking-[0.2em] text-[#D6D1C7] hover:text-[#F8F6F2] px-3 py-2"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-medium text-xs uppercase tracking-[0.2em] px-4 py-2.5 rounded-lg transition-colors"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden text-[#F8F6F2] p-2 cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-[#18181B] border-b border-white/10 px-6 py-5 space-y-4">
            <div className="flex flex-col gap-3">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Home
              </NavLink>
              <NavLink to="/rooms" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Rooms
              </NavLink>
              <NavLink to="/about" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                About
              </NavLink>
              <NavLink to="/contact" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Contact
              </NavLink>
              {isAuthenticated && (
                <NavLink
                  to={roleHome}
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  {roleNavLabel}
                </NavLink>
              )}
            </div>
            <div className="pt-3 border-t border-white/10 flex items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left text-xs uppercase tracking-wider text-[#C6A463] py-2 cursor-pointer"
                >
                  Sign Out ({user?.fullName})
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center border border-white/20 text-xs uppercase tracking-wider py-2.5 rounded-lg"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center bg-[#C6A463] text-[#0F0F10] font-medium text-xs uppercase tracking-wider py-2.5 rounded-lg"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#0A0A0B] border-t border-white/10 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <p className="text-xl font-semibold tracking-[0.18em] font-serif-display text-[#F8F6F2]">
              BLACKWOOD
            </p>
            <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463] mt-1">
              Luxury Stays. Seamless Reservations.
            </p>
            <p className="text-xs text-[#D6D1C7]/70 mt-4 leading-relaxed">
              An intimate coastal sanctuary on Marine Drive offering bespoke Deluxe and Premium
              residences with discreet 24-hour hospitality.
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463] mb-3">Navigation</p>
            <ul className="space-y-2 text-xs text-[#D6D1C7]/80">
              <li>
                <Link to="/rooms" className="hover:text-[#F8F6F2]">
                  Deluxe &amp; Premium Rooms
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#F8F6F2]">
                  About BLACKWOOD
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#F8F6F2]">
                  Contact &amp; Directions
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463] mb-3">Guest Services</p>
            <ul className="space-y-2 text-xs text-[#D6D1C7]/80">
              <li>
                <Link to="/login" className="hover:text-[#F8F6F2]">
                  Guest Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#F8F6F2]">
                  Create Guest Account
                </Link>
              </li>
              <li className="inline-flex items-center gap-1.5 text-[#D6D1C7]/60 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C6A463]" />
                18 Marine Drive, South Mumbai
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/5 py-4 text-center text-[11px] text-[#D6D1C7]/50">
          © 2026 BLACKWOOD Hotel. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
