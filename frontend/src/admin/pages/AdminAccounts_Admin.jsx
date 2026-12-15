import { useCallback, useEffect, useState } from 'react'
import Card from '../components/Card'

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('ec_token') || ''}`, 'Content-Type': 'application/json' })

export default function AdminAccounts_Admin() {
  const [admins, setAdmins] = useState([])
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadAdmins = useCallback(async () => {
    try {
      const response = await fetch(`${API}/manage/admins`, { headers: headers() })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load administrators')
      setAdmins(data.data || [])
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { loadAdmins() }, [loadAdmins])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    if (form.password.length < 8) return setError('Password must be at least 8 characters.')
    setSaving(true)
    try {
      const response = await fetch(`${API}/manage/admins`, {
        method: 'POST', headers: headers(), body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to create administrator')
      setForm({ fullName: '', email: '', phone: '', password: '' })
      setMessage('Administrator account created successfully.')
      await loadAdmins()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#232734]">Administrator Accounts</h1>
        <p className="mt-1 text-sm text-gray-500">Create and manage access for trusted Vendo administrators.</p>
      </div>
      <Card>
        <div className="p-5 sm:p-6">
          <h2 className="text-base font-semibold mb-4">Add an administrator</h2>
          {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
          {message && <p role="status" className="mb-3 text-sm text-green-700">{message}</p>}
          <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-sm font-medium">Full name
              <input required value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-medium">Email
              <input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-medium">Phone
              <input required type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-medium">Temporary password
              <input required type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="mt-1 w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <div className="sm:col-span-2">
              <button disabled={saving} className="rounded bg-[#1b84ff] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Creating…' : 'Create administrator'}</button>
            </div>
          </form>
        </div>
      </Card>
      <Card>
        <div className="p-5 sm:p-6">
          <h2 className="text-base font-semibold mb-4">Existing administrators</h2>
          {loading ? <p className="text-sm text-gray-500">Loading…</p> : admins.length === 0 ? <p className="text-sm text-gray-500">No administrator accounts found.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b text-gray-500"><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Email</th><th className="py-2">Phone</th></tr></thead>
                <tbody>{admins.map(admin => <tr key={admin._id} className="border-b last:border-0"><td className="py-3 pr-4 font-medium">{admin.fullName}</td><td className="py-3 pr-4">{admin.email}</td><td className="py-3">{admin.phone}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
