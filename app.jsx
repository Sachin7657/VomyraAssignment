import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const date = (value) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function App() {
  const [db, set] = useState(null),
    [busy, wait] = useState(true),
    [error, warn] = useState("");
  const [selected, pick] = useState(101),
    [query, search] = useState(""),
    [status, filter] = useState("All");
  const [mode, simulate] = useState("normal"),
    [creating, create] = useState(false);
  async function run(action, extra = {}, offline = false) {
    wait(true);
    warn("");
    try {
      if (action) {
        const response = await fetch("/api/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            version: db.version,
            issue: t?.id,
            request: r?.id,
            mode,
            ...extra,
          }),
        });
        if (!response.ok) throw Error();
        pick((await response.json()).selected);
        if (action === "new") {
          create(false);
          search("");
        }
        filter("All");
      }
      const res = await fetch("/api/desk?fail=" + Number(offline));
      if (!res.ok) throw Error();
      set(await res.json());
    } catch {
      warn("Could not confirm current data. Reload before continuing.");
      set(null);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run();
  }, []);
  if (!db)
    return (
      <main>
        {error || "Loading…"}{" "}
        {error && <button onClick={() => run()}>Reload</button>}
      </main>
    );
  const owner = (x) => db.customers.find((c) => c.id === x.customer);
  const list = db.issues.filter(
    (x) =>
      (status === "All" || x.status === status) &&
      [owner(x).name, x.title, x.id]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const t = list.find((x) => x.id === selected) || list[0],
    r = t?.requests[0];
  const failed = db.issues[0].history === null;
  const button = (label, action, extra = {}, primary = false) => (
    <button
      className={primary ? "primary" : ""}
      onClick={() => run(action, extra)}
    >
      {label}
    </button>
  );
  return (
    <main>
      <header>
        <b>
          <i>∿</i> Voice desk
        </b>
        <small>Local simulation</small>
      </header>
      <fieldset disabled={busy}>
        <section>
          <h1>Repeat callers</h1>
          <button className="primary" onClick={() => create(!creating)}>
            {creating ? "Close form" : "+ New issue"}
          </button>
        </section>
        {creating && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.target;
              run("new", {
                customer: Number(f.caller.value),
                title: f.subject.value,
              });
            }}
          >
            <select
              name="caller"
              aria-label="Caller"
              defaultValue={t?.customer || 0}
            >
              <option value="0">New fictional caller</option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              name="subject"
              placeholder="Fictional issue title"
              required
              pattern=".*\S.*"
              maxLength={70}
            />
            <button>Create issue</button>
          </form>
        )}
        <div className="tools">
          <input
            type="search"
            placeholder="Search caller, issue or ID"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Ticket status"
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            {["All", "Open", "Resolved", "Reopened"].map((s) => (
              <option key={s} value={s}>
                {s === "All" ? "All issues" : s}
              </option>
            ))}
          </select>
          <button onClick={() => run(null, {}, !failed)}>
            {failed ? "Retry history" : "Simulate history failure"}
          </button>
        </div>
        {failed && (
          <p role="alert">Sheets unavailable. All call outcomes are unknown.</p>
        )}
        <div className="layout">
          <article>
            {list.length === 0
              ? "No matching issues"
              : list.map((x) => (
                  <button
                    className="row"
                    key={x.id}
                    aria-pressed={x === t}
                    onClick={() => pick(x.id)}
                  >
                    <div>
                      <strong>{owner(x).name}</strong>
                      <small>
                        #{x.id} · {x.title}
                      </small>
                    </div>
                    <div>
                      <span data-state={x.status}>{x.status}</span>
                      <small>{x.last}</small>
                    </div>
                  </button>
                ))}
          </article>
          {t && (
            <article className="details">
              <small>
                #{t.id} · {owner(t).name}
              </small>
              <h2>{t.title}</h2>
              <fieldset disabled={failed}>
                <div className="actions">
                  {button("Log enquiry", "contact")}
                  {t.status === "Resolved"
                    ? button("Reopen issue", "reopen")
                    : !["Pending", "Initiated", "Uncertain"].includes(
                        r?.state,
                      ) && button("Mark resolved", "resolve")}
                </div>
                <div className="panel">
                  <b>Callback · {r?.state || "None"}</b>
                  {r?.state === "Pending" ? (
                    <>
                      <label>
                        Mock response{" "}
                        <select
                          value={mode}
                          onChange={(e) => simulate(e.target.value)}
                        >
                          <option value="normal">Normal</option>
                          <option value="fail">Provider failure</option>
                          <option value="timeout">Timeout</option>
                        </select>
                      </label>
                      <div className="actions">
                        {button("Approve callback", "approve", {}, true)}
                        {button("Reject", "reject")}
                        {button("Cancel", "cancel")}
                      </div>
                    </>
                  ) : ["Initiated", "Uncertain"].includes(r?.state) ? (
                    <>
                      <code>
                        {r.state === "Initiated"
                          ? r.callId
                          : "Check existing attempt before retrying"}
                      </code>
                      <small>Simulate verified result</small>
                      <div className="actions">
                        {["Resolved", "No answer", "Follow-up needed"].map(
                          (result) => (
                            <button
                              key={result}
                              onClick={() => run("finish", { result })}
                            >
                              {result}
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  ) : (
                    t.status !== "Resolved" &&
                    button(
                      r?.state === "Failed"
                        ? "Request retry"
                        : "Request callback",
                      "request",
                      {},
                      true,
                    )
                  )}
                </div>
              </fieldset>
              <h3>Call history</h3>
              {failed
                ? "Unknown"
                : t.history.map((c) => (
                    <div className="event" key={c.id}>
                      <b>{c.result}</b>
                      <small>
                        {c.direction} · {date(c.at)}
                      </small>
                      <code>{c.id}</code>
                    </div>
                  ))}
              {t.requests.length > 0 && (
                <details>
                  <summary>Callback requests ({t.requests.length})</summary>
                  {t.requests.map((x) => (
                    <p key={x.id}>
                      {x.state} · {date(x.at)}
                    </p>
                  ))}
                </details>
              )}
            </article>
          )}
        </div>
      </fieldset>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
