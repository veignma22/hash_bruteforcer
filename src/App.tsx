import { useEffect, useRef, useState } from "react";
import "./App.css";

type UserRow = {
  name: string;
  email: string;
  hash: string;
  checked: boolean;
  password?: string;
};

// parsovani csv
function parseCSV(text: string): UserRow[] { // https://www.youtube.com/watch?v=oencyPPBTUQ
  const lines = text.trim().split("\n");
  return lines.slice(1).map(line => {
    const [name, email, hash, checked] = line.split(",");
    return {
      name,
      email,
      hash: hash.toLowerCase(),
      checked: checked === "TRUE"
    };
  });
}

function App() {
  const workerRef = useRef<Worker | null>(null);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [results, setResults] = useState<UserRow[]>([]);
  const [minLen, setMinLen] = useState(1);
  const [maxLen, setMaxLen] = useState(3);
  const [running, setRunning] = useState(false);
  const [tested, setTested] = useState(0);
  const [log, setLog] = useState("");

  useEffect(() => {
    workerRef.current = new Worker(
      new URL("./bruteforce.worker.ts", import.meta.url),
      { type: "module" }
    );

    workerRef.current.onmessage = (e) => {
      const { type } = e.data;

      if (type === "LOG") {
        setLog(e.data.msg);
      }

      if (type === "FOUND") {
        setResults(prev => [...prev, e.data.payload]);
      }

      if (type === "PROGRESS") {
        setTested(e.data.tested);
      }

      if (type === "DONE") {
        setRunning(false);
      }
    };

    return () => workerRef.current?.terminate();
  }, []);

  // nacteni csv
  const handleCsv = async (file: File) => { // https://www.youtube.com/watch?v=oencyPPBTUQ
    const text = await file.text();
    setUsers(parseCSV(text));
    setResults([]);
    setTested(0);
  };

  const startBruteforce = () => {
    setRunning(true);
    setResults([]);
    setTested(0);

    workerRef.current?.postMessage({
      users,
      minLen,
      maxLen
    });
  };

  return (
    <>
      <h2>Bruteforcer</h2>

      <input
        type="file"
        accept=".csv"
        onChange={e => e.target.files && handleCsv(e.target.files[0])}
      />

      <div style={{ marginTop: 10 }}>
        <label>Min délka:</label>
        <input
          type="number"
          min={1}
          value={minLen}
          onChange={e => setMinLen(+e.target.value)}
        />

        <label style={{ marginLeft: 10 }}>Max délka:</label>
        <input
          type="number"
          min={minLen}
          value={maxLen}
          onChange={e => setMaxLen(+e.target.value)}
        />
      </div>

      <button
        style={{ marginTop: 10 }}
        onClick={startBruteforce}
        disabled={running || users.length === 0}
      >
        Spustit bruteforce
      </button>

      {running && <p>Vyzkoušeno kombinací: {tested}</p>}
      {log && <p style={{ color: "gray" }}>{log}</p>}

      <h3>Nalezená hesla</h3>
      <ul>
        {results.map((u, i) => (
          <li key={i}>
            <strong>{u.name}</strong> - {u.email} - {" "}
            <code>{u.password}</code>
          </li>
        ))}
      </ul>
    </>
  );
}

export default App;
