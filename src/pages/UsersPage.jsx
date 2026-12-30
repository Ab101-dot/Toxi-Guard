import { useState } from 'react'
import { TableShell } from '../components/TableShell'
import { PageHeader, StatusBadge } from '../components/ui'
import { updateUserRole } from '../services/api'
import { friendlyMessage } from '../services/errors'
import { ROLES } from '../utils/roles'

function RoleBadge({ role }) {
  const styles = {
    Admin: 'border border-slate-900 bg-slate-950 text-white',
    Moderator: 'border border-cyan-300 bg-cyan-50 text-cyan-800',
    User: 'border border-slate-300 bg-slate-100 text-slate-700',
  }

  return <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold leading-none ${styles[role]}`}>{role}</span>
}

const COLUMNS = ['Name', 'Email', 'Role', 'Status', 'Created date']

export function UsersPage({ users, currentUser, onUsersChange, onNotify, onRoleChanged }) {
  const [pendingId, setPendingId] = useState(null)
  const isAdmin = currentUser?.role === 'Admin'

  const setRole = (userId, role) =>
    onUsersChange((current) => current.map((user) => (user.id === userId ? { ...user, role } : user)))

  const handleRoleChange = async (user, role) => {
    const previous = user.role
    if (role === previous) return
    setRole(user.id, role)
    setPendingId(user.id)
    try {
      await updateUserRole(user.id, role)
      onRoleChanged?.({ user, from: previous, to: role })
      onNotify('Role updated', `${user.name} is now ${role}.`, 'success')
    } catch (err) {
      setRole(user.id, previous)
      onNotify('Could not update role', friendlyMessage(err), 'warning')
    } finally {
      setPendingId(null)
    }
  }

  const renderRole = (user) => {
    const isSelf = user.id === currentUser?.id
    if (!isAdmin) return <RoleBadge role={user.role} />
    return (
      <select
        aria-label={`Role for ${user.name}`}
        value={user.role}
        disabled={isSelf || pendingId === user.id}
        title={isSelf ? "You can't change your own role" : undefined}
        onChange={(event) => handleRoleChange(user, event.target.value)}
        className="field-control h-11 px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:h-10"
      >
        {ROLES.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        sampleData
        description={
          isAdmin
            ? 'Review accounts and change what each person can access.'
            : 'Review accounts and the role each person holds.'
        }
      />

      <TableShell label="Users and roles" columns={COLUMNS} className="hidden xl:block">
        {users.map((user) => (
          <tr key={user.id} className="transition-colors hover:bg-slate-50/80">
            <td className="px-4 py-4 text-sm font-bold text-slate-900">{user.name}</td>
            <td className="break-all px-4 py-4 text-sm font-medium text-slate-700">{user.email}</td>
            <td className="px-4 py-4">
              {renderRole(user)}
            </td>
            <td className="px-4 py-4"><StatusBadge status={user.status} /></td>
            <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-slate-600">{user.createdAt}</td>
          </tr>
        ))}
      </TableShell>

      <ul className="space-y-3 xl:hidden" aria-label="Users and roles">
        {users.map((user) => (
          <li key={user.id} className="premium-panel min-w-0 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words text-base font-bold text-slate-900">{user.name}</p>
              <StatusBadge status={user.status} />
            </div>
            <p className="mt-1 break-all text-sm font-medium text-slate-600">{user.email}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {renderRole(user)}
              <p className="text-xs font-semibold text-slate-500">Created {user.createdAt}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
