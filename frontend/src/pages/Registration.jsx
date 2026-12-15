import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Container from '../components/common/Container'
import { VendoLogo, VendoArtwork } from '../components/brand/VendoBrand'
import { useAuth } from '../context/AuthContext'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')

async function readResponse(response) {
  const text = await response.text()
  try { return JSON.parse(text) } catch {
    throw new Error(response.status === 401 || response.status === 403
      ? 'The server is blocking access. Please contact support.'
      : 'The server returned an invalid response. Please try again shortly.')
  }
}

export default function Register() {
  const [setupRequired, setSetupRequired] = useState(null)
  const [accountType, setAccountType] = useState('customer')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [shopName, setShopName] = useState('')
  const [setupKey, setSetupKey] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingSetup, setCheckingSetup] = useState(true)
  const { login } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    fetch(`${API_URL}/auth/bootstrap-status`)
      .then(readResponse)
      .then(data => {
        if (active) {
          setSetupRequired(Boolean(data.setupRequired))
          if (data.setupRequired) setAccountType('admin')
        }
      })
      .catch(err => { if (active) setError(err.message || 'Unable to check account setup. Please refresh.') })
      .finally(() => { if (active) setCheckingSetup(false) })
    return () => { active = false }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) return setError('Passwords do not match.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (!agreed) return setError('Please accept the terms and conditions.')
    if (setupRequired && (!email.trim() || !phone.trim())) return setError('The first administrator must provide both email and phone number.')
    if (accountType === 'seller' && (!email.trim() || !phone.trim() || !shopName.trim()))
      return setError('Sellers must provide an email, phone number, and shop name.')
    if (accountType === 'customer' && !email.trim() && !phone.trim())
      return setError('Please provide an email address or phone number.')

    setLoading(true)
    try {
      const endpoint = setupRequired
        ? '/auth/register/first-admin'
        : accountType === 'seller' ? '/auth/register/seller' : '/auth/register'
      const payload = {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        ...(setupRequired && { setupKey }),
        ...(accountType === 'seller' && { shopName: shopName.trim() }),
      }
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await readResponse(response)
      if (!response.ok || !data.success) throw new Error(data.message || 'Registration failed.')
      login(data.token, data.user, data.role)
      navigate(data.role === 'admin' ? '/admin/dashboard' : data.role === 'seller' ? '/seller/dashboard' : '/user/dashboard')
    } catch (err) {
      setError(err.message || 'Unable to create your account. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const isAdminSetup = setupRequired === true
  const title = isAdminSetup ? 'Create the first administrator' : 'Create your Vendo account'

  return (
    <div className="bg-white min-h-screen flex items-center py-8">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-2 max-w-4xl mx-auto border border-gray-200">
          <div className="hidden p-4 lg:block"><VendoArtwork /></div>
          <div className="p-5 sm:p-6 lg:p-8 flex flex-col justify-center">
            <div className="mb-4"><VendoLogo showTagline /></div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#14283F] mb-2">{title}</h1>
            <p className="text-sm text-gray-500 mb-5">
              {checkingSetup ? 'Checking marketplace setup…' : isAdminSetup
                ? 'This secure first-time setup creates the marketplace administrator.'
                : 'Choose whether you want to shop on Vendo or open a seller account.'}
            </p>

            {error && <div role="alert" className="mb-4 px-3 py-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded">{error}</div>}

            {!checkingSetup && setupRequired === false && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                <button type="button" onClick={() => setAccountType('customer')}
                  className={`rounded-lg border px-3 py-3 text-sm font-semibold ${accountType === 'customer' ? 'border-[#0080FF] bg-blue-50 text-[#0066CC]' : 'border-gray-200 text-gray-600'}`}>
                  Customer
                </button>
                <button type="button" onClick={() => setAccountType('seller')}
                  className={`rounded-lg border px-3 py-3 text-sm font-semibold ${accountType === 'seller' ? 'border-[#0080FF] bg-blue-50 text-[#0066CC]' : 'border-gray-200 text-gray-600'}`}>
                  Seller
                </button>
              </div>
            )}

            <form className="space-y-3" onSubmit={handleSubmit}>
              <div>
                <label className="text-xs font-bold text-gray-700">Full name</label>
                <input value={fullName} onChange={e => setFullName(e.target.value)} required autoComplete="name"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="Your full name" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Email address{accountType === 'customer' && !isAdminSetup ? ' (optional if phone is provided)' : ''}</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required={isAdminSetup || accountType === 'seller'}
                  autoComplete="email" className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="you@example.com" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Phone number{accountType === 'customer' && !isAdminSetup ? ' (optional if email is provided)' : ''}</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} required={isAdminSetup || accountType === 'seller'}
                  autoComplete="tel" className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="Your phone number" />
              </div>
              {!isAdminSetup && accountType === 'seller' && (
                <div>
                  <label className="text-xs font-bold text-gray-700">Shop name</label>
                  <input value={shopName} onChange={e => setShopName(e.target.value)} required
                    className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="Your store name" />
                </div>
              )}
              {isAdminSetup && (
                <div>
                  <label className="text-xs font-bold text-gray-700">Private administrator setup key</label>
                  <input type="password" value={setupKey} onChange={e => setSetupKey(e.target.value)} required autoComplete="off"
                    className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="Provided by the Vendo site owner" />
                  <p className="mt-1 text-xs text-gray-500">This prevents strangers from claiming the first administrator account.</p>
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-gray-700">Password</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoComplete="new-password"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="At least 8 characters" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700">Confirm password</label>
                <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 mt-1 text-sm outline-none focus:border-[#0080FF]" placeholder="Confirm your password" />
              </div>
              <label className="flex items-start gap-2 text-xs text-gray-600">
                <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5" />
                <span>I agree to the <Link to="/terms-conditions" className="text-[#0080FF] font-semibold">terms and conditions</Link>.</span>
              </label>
              <button type="submit" disabled={loading || checkingSetup || setupRequired === null}
                className="w-full bg-[#0080FF] text-white rounded-md py-3 text-sm font-semibold hover:bg-[#0066CC] transition-colors disabled:opacity-60">
                {loading ? 'Creating account…' : isAdminSetup ? 'Create Administrator' : accountType === 'seller' ? 'Create Seller Account' : 'Create Customer Account'}
              </button>
            </form>
            <p className="text-sm text-gray-500 mt-5">Already have an account?
              <Link to="/login" className="ml-1 font-bold text-[#0080FF] hover:underline">Log in</Link>
            </p>
            <Link to="/" className="mt-4 text-sm font-bold text-[#0080FF] hover:underline">← Back to shopping</Link>
          </div>
        </div>
      </Container>
    </div>
  )
}
