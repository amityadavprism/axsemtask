function Home({ user }) {
  return (
    <div className="home-page">
      <div className="page-heading">
        <p className="eyebrow">HOME</p>
        <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
        <p>Your account overview is ready.</p>
      </div>
      <section className="content-card">
        <h2>Account overview</h2>
        <div className="overview-grid">
          <div>
            <span>Name</span>
            <strong>{user.name}</strong>
          </div>
          <div>
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
          <div>
            <span>Role</span>
            <strong>{user.role === "admin" ? "Administrator" : "User"}</strong>
          </div>
          <div>
            <span>Member since</span>
            <strong>
              {user.createdAt
                ? new Date(user.createdAt).toLocaleDateString()
                : "Recently"}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
export default Home;
