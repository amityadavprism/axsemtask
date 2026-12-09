function Sidebar({ user, activePage, navigate, onLogout, onClose }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-heading"><p className="side-label">MENU</p><button className="sidebar-close" type="button" onClick={onClose} aria-label="Close sidebar" title="Close sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      <button
        className={activePage === "home" ? "selected" : ""}
        onClick={() => navigate("/dashboard")}
      >
        Home
      </button>
      <button
        className={activePage === "profile" ? "selected" : ""}
        onClick={() => navigate("/profile")}
      >
        Profile
      </button>
      {user.role === "admin" && (
        <button
          className={activePage === "admin" ? "selected" : ""}
          onClick={() => navigate("/admin")}
        >
          Admin
        </button>
      )}
      <div className="sidebar-bottom">
        <span>{user.role === "admin" ? "Administrator" : "User"}</span>
        <button onClick={onLogout}>Sign out</button>
      </div>
    </aside>
  );
}
export default Sidebar;
