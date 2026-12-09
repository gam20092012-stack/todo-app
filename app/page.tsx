"use client";

import { useState, useEffect, FormEvent } from "react";
import type Database from "@tauri-apps/plugin-sql";

type Todo = {
  id: number;
  text: string;
  completed: boolean;
};

type TodoRow = {
  id: number;
  text: string;
  completed: number;
};

type FilterType = "all" | "active" | "completed";

const isTauriEnv = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [db, setDb] = useState<Database | null>(null);

  useEffect(() => {
    if (!isTauriEnv()) return;

    let active = true;
    (async () => {
      const { default: DatabaseClient } = await import(
        "@tauri-apps/plugin-sql"
      );
      const database = await DatabaseClient.load("sqlite:todos.db");
      await database.execute(
        "CREATE TABLE IF NOT EXISTS todos (id INTEGER PRIMARY KEY, text TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0)"
      );
      const rows = await database.select<TodoRow[]>(
        "SELECT id, text, completed FROM todos ORDER BY id DESC"
      );

      if (!active) return;
      setDb(database);
      setTodos(
        rows.map((row) => ({
          id: row.id,
          text: row.text,
          completed: Boolean(row.completed),
        }))
      );
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleAddTodo = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const newTodo: Todo = {
      id: Date.now(),
      text: trimmed,
      completed: false,
    };

    setTodos((prev) => [newTodo, ...prev]);
    setInput("");

    if (db) {
      await db.execute(
        "INSERT INTO todos (id, text, completed) VALUES ($1, $2, $3)",
        [newTodo.id, newTodo.text, 0]
      );
    }
  };

  const handleToggleTodo = async (id: number) => {
    const target = todos.find((t) => t.id === id);
    if (!target) return;

    const nextCompleted = !target.completed;
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, completed: nextCompleted } : todo
      )
    );

    if (db) {
      await db.execute("UPDATE todos SET completed = $1 WHERE id = $2", [
        nextCompleted ? 1 : 0,
        id,
      ]);
    }
  };

  const handleDeleteTodo = async (id: number) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));

    if (db) {
      await db.execute("DELETE FROM todos WHERE id = $1", [id]);
    }
  };

  const filteredTodos = todos.filter((todo) => {
    if (filter === "active") return !todo.completed;
    if (filter === "completed") return todo.completed;
    return true;
  });

  const activeCount = todos.filter((t) => !t.completed).length;

  return (
    <main className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-slate-800">할 일 관리</h1>
          <p className="mt-1 text-sm text-slate-500">
            남은 할 일 {activeCount}개
          </p>
        </header>

        <form onSubmit={handleAddTodo} className="flex gap-2 mb-6">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="할 일을 입력하세요..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 active:bg-blue-800 transition-colors cursor-pointer"
          >
            추가
          </button>
        </form>

        <div className="flex gap-1.5 mb-4 border-b border-slate-100 pb-3">
          {(
            [
              { key: "all", label: "전체" },
              { key: "active", label: "진행 중" },
              { key: "completed", label: "완료" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                filter === key
                  ? "bg-slate-800 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredTodos.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            {filter === "all"
              ? "등록된 할 일이 없습니다. 위에서 새 할 일을 추가해 보세요."
              : filter === "active"
                ? "진행 중인 할 일이 없습니다."
                : "완료된 할 일이 없습니다."}
          </div>
        ) : (
          <ul className="space-y-2">
            {filteredTodos.map((todo) => (
              <li
                key={todo.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 hover:bg-slate-50 transition-colors"
              >
                <label className="flex flex-1 items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={todo.completed}
                    onChange={() => handleToggleTodo(todo.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span
                    className={`text-sm ${
                      todo.completed
                        ? "line-through text-slate-400"
                        : "text-slate-700"
                    }`}
                  >
                    {todo.text}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => handleDeleteTodo(todo.id)}
                  aria-label="삭제"
                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
