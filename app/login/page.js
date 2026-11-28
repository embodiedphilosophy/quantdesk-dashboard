export default async function Login({ searchParams }) {
  const bad = (await searchParams).e;
  return (
    <main className="login">
      <div className="brand"><span className="mark" aria-hidden="true" />QuantDesk</div>
      <h1>Sign in</h1>
      <form method="post" action="/api/login">
        <label htmlFor="pw">Password</label>
        <input id="pw" name="password" type="password" autoComplete="current-password" autoFocus required />
        {bad ? <p className="err" role="alert">That password didn’t work.</p> : null}
        <button type="submit">Sign in</button>
      </form>
    </main>
  );
}
