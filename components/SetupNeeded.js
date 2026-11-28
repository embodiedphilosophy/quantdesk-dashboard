export default function SetupNeeded({ missing }) {
  return (
    <main className="login">
      <div className="brand"><span className="mark" aria-hidden="true" />QuantDesk</div>
      <h1>Setup isn’t finished</h1>
      <p>The dashboard is running, but these settings are still missing:</p>
      <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
      <p className="muted">Add them in Vercel under Settings → Environment Variables (and Storage for the Blob store), then redeploy.</p>
    </main>
  );
}
