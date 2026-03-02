import React, { useEffect, useState } from "react";

interface User {
  id: string;
  name: string;
  email: string;
}

// Branch B: added search filtering
export function UserList() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    fetch(`/api/users?${params}`)
      .then((r) => r.json())
      .then(setUsers);
  }, [search]);

  return (
    <div>
      <input
        type="search"
        placeholder="Search users..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul>
        {users.map((u) => (
          <li key={u.id}>
            {u.name} — {u.email}
          </li>
        ))}
      </ul>
    </div>
  );
}
