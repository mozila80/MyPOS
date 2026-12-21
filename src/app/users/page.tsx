import { UsersClient } from "@/components/users/users-client";
import { requireAdminPage } from "@/lib/auth";
import { getUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  await requireAdminPage();
  const users = await getUsers();
  return <UsersClient users={users} />;
}
