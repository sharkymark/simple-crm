import { useState, type FormEvent } from "react";
import { api } from "./api";

export default function Login({ onLogin }: { onLogin: (username: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ username: string }>("POST", "/api/login", { username, password });
      onLogin(r.username);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <form onSubmit={submit} className="bg-white border border-gray-200 rounded shadow p-6 w-80 space-y-3">
        <div className="login-brand bg-hn-orange text-white font-bold px-3 py-2 rounded">Simple CRM</div>
        <input className="border border-gray-300 rounded px-2 py-1 w-full" placeholder="Username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
        <input className="border border-gray-300 rounded px-2 py-1 w-full" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-red-700 text-sm">{error}</p>}
        <button className="btn-primary px-3 py-1 rounded font-semibold w-full">Log in</button>
      </form>
    </div>
  );
}
