import React, { useEffect, useState } from "react";

interface User {
  id: string;
  name: string;
  email: string;
}

// Branch A: added pagination
export function UserList() {
  const [users, setUsers] = useState<User[]>([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch(`/api/users?page=${page}`)
      .then((r) => r.json())
      .then(setUsers);
  }, [page]);

  return (
    <div>
      <ul>
        {users.map((u) => (
          <li key={u.id}>
            {u.name} — {u.email}
          </li>
        ))}
      </ul>
      <div className="pagination">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
        >
          Previous
        </button>
        <span>Page {page}</span>
        <button onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}
