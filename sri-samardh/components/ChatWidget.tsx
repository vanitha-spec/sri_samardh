"use client";
import { useState } from "react";

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState([
    { role: "assistant", content: "Welcome to Sri Samardh ☕ Ask me about our items!" },
  ]);

  async function send() {
    if (!input.trim()) return;
    const next = [...msgs, { role: "user", content: input }];
    setMsgs(next); setInput("");
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: next }),
    });
    const { reply } = await r.json();
    setMsgs([...next, { role: "assistant", content: reply }]);
  }

  return (
    <>
      <button onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 bg-amber-700 text-white rounded-full px-5 py-3 shadow-lg">
        💬 Chat
      </button>
      {open && (
        <div className="fixed bottom-20 right-5 w-80 h-96 bg-white border rounded-xl shadow-xl flex flex-col">
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : ""}>
                <span className={`inline-block px-3 py-2 rounded-lg ${m.role === "user" ? "bg-amber-100" : "bg-gray-100"}`}>
                  {m.content}
                </span>
              </div>
            ))}
          </div>
          <div className="flex border-t">
            <input value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && send()}
              className="flex-1 p-2 outline-none" placeholder="Ask about our items..." />
            <button onClick={send} className="px-4 text-amber-700">Send</button>
          </div>
        </div>
      )}
    </>
  );
}
