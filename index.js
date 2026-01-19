const express = require('express');
const { v4: uuid } = require('uuid');

const app = express();
app.use(express.json());

const users = new Map();
const groups = new Map();

/*
  Models:
  users: { id, name }
  groups: { id, name, members: [], balances: Map<userId -> Map<userId -> amount>> }
*/

// ---------------- USERS ----------------

app.post('/users', (req, res) => {
  const { name } = req.body;
  const id = uuid();
  users.set(id, { id, name });
  res.json({ message: "User created", user: { id, name } });
});

// ---------------- GROUPS ----------------

app.post('/groups', (req, res) => {
  const { name } = req.body;
  const id = uuid();
  groups.set(id, {
    id,
    name,
    members: [],
    balances: new Map()
  });
  res.json({ message: "Group created", groupId: id });
});

// Add user to group
app.post('/groups/:groupId/members', (req, res) => {
  const { groupId } = req.params;
  const { userId } = req.body;

  const group = groups.get(groupId);
  if (!group) return res.status(404).json({ error: "Group not found" });

  group.members.push(userId);

  // init balance row+col for this user
  group.members.forEach(id => {
    if (!group.balances.has(userId)) {
      group.balances.set(userId, new Map());
    }
    if (!group.balances.has(id)) {
      group.balances.set(id, new Map());
    }
    group.balances.get(userId).set(id, 0);
    group.balances.get(id).set(userId, 0);
  });

  res.json({ message: "User added to group" });
});

// ---------------- EXPENSES ----------------

app.post('/groups/:groupId/expense/equal', (req, res) => {
  const { groupId } = req.params;
  const { paidBy, totalAmount } = req.body;

  const group = groups.get(groupId);
  if (!group) return res.status(404).json({ error: "Group not found" });

  const splitAmount = totalAmount / group.members.length;

  group.members.forEach(memberId => {
    if (memberId !== paidBy) {
      group.balances.get(paidBy).set(memberId,
        group.balances.get(paidBy).get(memberId) + splitAmount
      );
    }
  });

  res.json({ message: "Expense added (equal)" });
});

app.post('/groups/:groupId/expense/exact', (req, res) => {
  const { groupId } = req.params;
  const { paidBy, splits } = req.body;

  const group = groups.get(groupId);
  if (!group) return res.status(404).json({ error: "Group not found" });

  splits.forEach(({ userId, amount }) => {
    if (userId !== paidBy) {
      group.balances.get(paidBy).set(userId,
        group.balances.get(paidBy).get(userId) + amount
      );
    }
  });

  res.json({ message: "Expense added (exact)" });
});

// ---------------- VIEW BALANCES ----------------

app.get('/groups/:groupId/balances', (req, res) => {
  const { groupId } = req.params;
  const group = groups.get(groupId);
  if (!group) return res.status(404).json({ error: "Group not found" });

  const result = [];
  group.members.forEach(a => {
    group.members.forEach(b => {
      const amount = group.balances.get(a).get(b);
      if (amount > 0) {
        result.push(`${users.get(b).name} owes ${users.get(a).name}: ${amount}`);
      }
    });
  });

  res.json(result.length ? result : "No balances");
});

// ---------------- SETTLE ----------------

app.post('/groups/:groupId/settle', (req, res) => {
  const { groupId } = req.params;
  const { from, to } = req.body;

  const group = groups.get(groupId);
  if (!group) return res.status(404).json({ error: "Group not found" });

  group.balances.get(to).set(from, 0);

  res.json({ message: "Settled successfully" });
});

app.listen(3000, () => console.log("Server running on port 3000"));
