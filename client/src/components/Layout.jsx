import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          JobTrail
        </Link>
        {user && (
          <nav className="topbar__nav">
            <NavLink to="/" end>
              Dashboard
            </NavLink>
            <NavLink to="/applications/new">Add application</NavLink>
            <span className="topbar__user">{user.name}</span>
            <button type="button" className="btn btn--ghost" onClick={logout}>
              Log out
            </button>
          </nav>
        )}
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
