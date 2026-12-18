import type { DB } from "./db.js";

const accounts = [
  ["Anthropic", "Technology", "anthropic.com", "555-0101", "admin", "Customer"],
  ["OpenAI", "Technology", "openai.com", "555-0102", "admin", "Prospect"],
  ["Lovable", "Technology", "lovable.dev", "555-0103", "admin", "Active"],
  ["Vercel", "Technology", "vercel.com", "555-0104", "admin", "Prospect"],
  ["Supabase", "Technology", "supabase.com", "555-0105", "admin", "Active"],
  ["Stripe", "Financial Services", "stripe.com", "555-0106", "admin", "Prospect"],
  ["Databricks", "Technology", "databricks.com", "555-0107", "admin", "Customer"],
  ["Cursor", "Technology", "cursor.com", "555-0108", "admin", "Active"],
  ["Replit", "Technology", "replit.com", "555-0109", "admin", "Prospect"],
  ["Cloudflare", "Technology", "cloudflare.com", "555-0110", "admin", "Churned"],
];

const people = [
  ["Ava", "Nguyen", "VP Engineering"], ["Ben", "Ortiz", "CTO"], ["Cara", "Lindqvist", "Director IT"],
  ["Dev", "Patel", "Head of Platform"], ["Elena", "Rossi", "CFO"], ["Finn", "Walsh", "Security Lead"],
  ["Gita", "Rao", "VP Product"], ["Hugo", "Brandt", "Procurement"], ["Iris", "Chen", "CIO"],
  ["Jon", "Kowalski", "DevOps Manager"], ["Kai", "Mori", "Architect"], ["Lena", "Fischer", "COO"],
  ["Milo", "Duarte", "Engineering Manager"], ["Nia", "Okafor", "Director Ops"], ["Omar", "Haddad", "VP Sales"],
  ["Pia", "Larsen", "CISO"], ["Quinn", "Murphy", "Product Manager"], ["Rhea", "Singh", "SRE Lead"],
  ["Sven", "Holm", "CEO"], ["Tara", "Bell", "Controller"],
];

const stages = ["Qualification", "Discovery", "Validation", "Negotiation", "Closed Won", "Closed Lost"];
const subjects = [
  "Send intro email", "Schedule discovery call", "Share pricing", "Security questionnaire",
  "Prepare demo", "Follow up on proposal", "Legal review", "Kickoff call",
];

function day(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function seedDemo(db: DB): void {
  const tx = db.transaction(() => {
    const addAccount = db.prepare(
      "INSERT INTO accounts (name, industry, website, phone, owner, status) VALUES (?, ?, ?, ?, ?, ?)",
    );
    accounts.forEach((a) => addAccount.run(...a));

    const addContact = db.prepare(
      "INSERT INTO contacts (account_id, first_name, last_name, email, phone, title) VALUES (?, ?, ?, ?, ?, ?)",
    );
    people.forEach(([first, last, title], i) => {
      const accountId = (i % accounts.length) + 1;
      addContact.run(accountId, first, last, `${first}.${last}@example.com`.toLowerCase(), `555-02${String(i).padStart(2, "0")}`, title);
    });

    const addOpp = db.prepare(
      "INSERT INTO opportunities (account_id, name, stage, amount, close_date) VALUES (?, ?, ?, ?, ?)",
    );
    for (let i = 0; i < 12; i++) {
      const accountId = (i % accounts.length) + 1;
      addOpp.run(accountId, `${accounts[accountId - 1][0]} ${i < 8 ? "Platform" : "Expansion"}`, stages[i % stages.length], 15000 + i * 12500, day(14 + i * 9));
    }

    const addTask = db.prepare(
      "INSERT INTO tasks (account_id, contact_id, opportunity_id, subject, due_date, status) VALUES (?, ?, ?, ?, ?, ?)",
    );
    for (let i = 0; i < 20; i++) {
      const contactId = i + 1;
      const accountId = ((contactId - 1) % accounts.length) + 1;
      const oppId = i < 12 ? i + 1 : null;
      addTask.run(accountId, contactId, oppId, subjects[i % subjects.length], day(i - 5), ["Completed", "Not Started", "In Progress", "Not Started"][i % 4]);
    }
  });
  tx();
}
