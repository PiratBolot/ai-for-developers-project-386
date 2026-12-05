import { SystemClient } from "@call-calendar/api-client";
import { useEffect, useState } from "react";
import "./App.css";

const apiBase = `${window.location.origin}/api/calendar`;

function App() {
  const [health, setHealth] = useState<string>("…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // SDK кладёт URL только в options.endpoint (первый аргумент codegen не подставляет).
    const client = new SystemClient(apiBase, {
      endpoint: apiBase,
      allowInsecureConnection: import.meta.env.DEV,
    });
    client
      .health()
      .then((res) => setHealth(res.status))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : String(err));
      });
  }, []);

  return (
    <main className="app">
      <h1>Календарь звонков</h1>
      <p className="hint">Каркас · API через сгенерированный SDK</p>
      <section className="card">
        <h2>Health (временный)</h2>
        {error ? (
          <p className="error">{error}</p>
        ) : (
          <p>
            Статус: <strong>{health}</strong>
          </p>
        )}
      </section>
    </main>
  );
}

export default App;
