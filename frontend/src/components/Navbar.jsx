function Navbar({
  user,
  onMenu,
  onProfile,
  onHome,
  onTheme,
  theme,
  onSearch,
  query,
  setQuery,
  searching,
  results,
}) {
  return (
    <header className="topbar">
      <button
        className="menu-button"
        type="button"
        onClick={onMenu}
        aria-label="Toggle menu"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <form className="search-form" onSubmit={onSearch}>
        <input
          aria-label="Search"
          placeholder="Search your account"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit">{searching ? "Searching" : "Search"}</button>
        {query && results.length > 0 && (
          <div className="search-results">
            {results.map((item) => (
              <button type="button" key={item.id} onClick={onProfile}>
                {item.name} · {item.email}
              </button>
            ))}
          </div>
        )}
      </form>
      <div className="top-actions">
        <button
          className="theme-button"
          type="button"
          onClick={onTheme}
          aria-label={
            theme === "light" ? "Switch to dark mode" : "Switch to light mode"
          }
          title={theme === "light" ? "Dark mode" : "Light mode"}
        >
          {theme === "light" ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
          )}
        </button>
        <button
          className="profile-button"
          type="button"
          onClick={onProfile}
          aria-label="Open profile"
        >
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" />
          ) : (
            (user.name || "U").slice(0, 1).toUpperCase()
          )}
        </button>
      </div>
    </header>
  );
}
export default Navbar;
