import { useNavigate } from 'react-router-dom'
import { VendoLogo, VendoArtwork } from '../components/brand/VendoBrand'

export default function Login() {
  const navigate = useNavigate()

  return (
    <main className="min-h-screen bg-[#F4F7F9] px-4 py-8 sm:px-6 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E5EBEF] bg-white shadow-[0_24px_80px_rgba(20,40,63,0.10)] lg:grid-cols-[1.05fr_.95fr]">
        <div className="hidden p-4 lg:block"><VendoArtwork /></div>
        <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-10">
          <VendoLogo showTagline className="mb-10" />
          <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-[#119D91]">Welcome to Vendo</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#14283F]">Good to see you.</h1>
          <p className="mt-3 mb-8 text-sm leading-6 text-[#64748B]">Choose how you would like to continue.</p>
          <button onClick={() => navigate('/user/pages/login')} className="mb-3 w-full rounded-xl bg-[#14283F] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#203D5B]">Login as Customer</button>
          <button onClick={() => navigate('/seller/pages/login')} className="mb-3 w-full rounded-xl border border-[#D8E3EA] bg-white px-5 py-4 text-sm font-bold text-[#14283F] transition hover:border-[#22B8AA] hover:bg-[#F2FBF9]">Login as Seller</button>
          <button onClick={() => navigate('/admin/pages/login')} className="w-full rounded-xl border border-[#D8E3EA] bg-white px-5 py-4 text-sm font-bold text-[#14283F] transition hover:border-[#22B8AA] hover:bg-[#F2FBF9]">Login as Admin</button>
          <button onClick={() => navigate('/registration')} className="mt-7 text-sm font-semibold text-[#119D91] hover:underline">New to Vendo? Create an account</button>
          <button onClick={() => navigate('/')} className="mt-6 text-sm font-semibold text-[#64748B] hover:text-[#14283F]">← Back to shopping</button>
        </section>
      </div>
    </main>
  )
}
