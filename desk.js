import { randomBytes } from "node:crypto";
const id = () => randomBytes(12).toString("hex");
const now = () => new Date().toISOString();
const ago = (n) => new Date(Date.now() - n * 3600000).toISOString();
export const outcomes = ["Resolved", "Follow-up needed", "No answer"];
export function seed() {
  const customers = [
    "Rahul Verma",
    "Mira Shah",
    "Arun Rao",
    "Tara Roy",
    "Kabir Sen",
  ].map((name, i) => ({ id: i + 1, name, number: "000000000" + (i + 1) }));
  const issues = [
    "Refund pending",
    "Delivery change",
    "Invoice copy",
    "Account access",
    "Order tracking",
    "Payment declined",
  ].map((title, i) => ({
    id: 101 + i,
    title,
    customer: (i % 5) + 1,
    status: ["Open", "Reopened", "Resolved", "Open", "Resolved", "Resolved"][i],
  }));
  const calls = issues.flatMap((t, i) => [
    {
      id: id(),
      issue: t.id,
      at: ago(48 + i),
      result: "Follow-up needed",
      direction: "Inbound",
    },
    {
      id: id(),
      issue: t.id,
      at: ago(2 + i),
      result: t.status === "Resolved" ? "Resolved" : "No answer",
      direction: "Outbound",
    },
  ]);
  return {
    customers,
    issues,
    calls,
    requests: [{ id: id(), issue: 101, state: "Pending", at: now() }],
    version: 0,
  };
}
function check(ok) {
  if (!ok) throw Error("Invalid action. Refresh and check the ticket.");
}
export function initiate({
  customer_name,
  customer_number,
  assistant_id,
  assigned_number,
  additional_data,
}) {
  check(
    customer_name &&
      /^0{7}\d{3}$/.test(customer_number) &&
      /^[a-f0-9]{24}$/.test(assistant_id) &&
      !assigned_number,
  );
  return {
    success: true,
    data: {
      id: id(),
      status: "initiated",
      customer_number,
      assistant_number: "0000000000",
      provider: "Mock",
      additional_data,
    },
  };
}
const sheets = {
  read(db, issue, offline) {
    if (offline) throw Error("History unavailable");
    return db.calls
      .filter((c) => c.issue === issue && c.result)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  },
};
export function view(db, offline) {
  return {
    version: db.version,
    customers: db.customers,
    issues: db.issues.map((t) => {
      const requests = db.requests.filter((r) => r.issue === t.id).reverse();
      let history = null;
      try {
        history = sheets.read(db, t.id, offline);
      } catch (e) {
        if (!offline) throw e;
      }
      return {
        ...t,
        requests,
        history,
        last:
          history === null ? "Unknown" : (history[0]?.result ?? "No history"),
      };
    }),
  };
}
export function change(
  db,
  { action, issue, customer, title, request, mode, result, version },
) {
  check(version === db.version);
  const at = now();
  if (action === "new") {
    check(
      typeof title === "string" &&
        title.trim() &&
        title.length <= 70 &&
        db.customers.length < 999,
    );
    if (!customer) {
      customer = db.customers.length + 1;
      db.customers.push({
        id: customer,
        name: "Demo caller " + customer,
        number: String(customer).padStart(10, "0"),
      });
    }
    check(db.customers.some((c) => c.id === customer));
    issue = 101 + db.issues.length;
    db.issues.unshift({
      id: issue,
      customer,
      title: title.trim(),
      status: "Open",
    });
    action = "contact";
  }
  const t = db.issues.find((x) => x.id === issue);
  check(t);
  const r = db.requests.findLast((x) => x.issue === issue);
  const active = r && ["Pending", "Initiated", "Uncertain"].includes(r.state);
  if (["contact", "reopen", "resolve"].includes(action)) {
    check(
      action === "contact" ||
        (!active && (action === "reopen") === (t.status === "Resolved")),
    );
    if (action === "reopen") t.status = "Reopened";
    if (action === "resolve") t.status = "Resolved";
    db.calls.push({
      id: id(),
      issue,
      at,
      direction: action === "resolve" ? "Staff" : "Inbound",
      result:
        action === "resolve"
          ? "Resolved"
          : action === "reopen"
            ? "Issue reopened"
            : "Enquiry",
    });
  } else if (action === "request") {
    check(!active && t.status !== "Resolved");
    db.requests.push({ id: id(), issue, state: "Pending", at });
  } else {
    check(r && request === r.id);
    if (action === "finish") {
      check(
        ["Initiated", "Uncertain"].includes(r.state) &&
          outcomes.includes(result),
      );
      const call = db.calls.find((c) => c.id === r.callId);
      Object.assign(call, { at, result });
      r.state = "Completed";
      if (result === "Resolved") t.status = "Resolved";
    } else {
      check(
        r.state === "Pending" &&
          ["approve", "reject", "cancel"].includes(action),
      );
      if (action !== "approve")
        r.state = action === "reject" ? "Rejected" : "Cancelled";
      else if (mode === "fail") r.state = "Failed";
      else {
        const c = db.customers.find((x) => x.id === t.customer);
        const { data } = initiate({
          customer_name: c.name,
          customer_number: c.number,
          assistant_id: "000000000000000000000001",
          additional_data: { issue, request },
        });
        r.state = mode === "timeout" ? "Uncertain" : "Initiated";
        r.callId = data.id;
        db.calls.push({
          id: data.id,
          issue,
          at,
          direction: "Outbound",
          result: null,
        });
      }
    }
  }
  db.version++;
  return issue;
}
