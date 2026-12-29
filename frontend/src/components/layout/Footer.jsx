import { Link } from 'react-router-dom'
import { VendoLogo } from '../brand/VendoBrand'

const columns = [
  { title: 'Explore', links: [
    ['Shop all categories', '/categories'],
    ['Flash deals', '/flash-sale'],
    ['Find a shop', '/seller'],
    ['Contact support', '/contact'],
    ['About Vendo', '/about'],
  ] },
  { title: 'Your account', links: [
    ['Sign in', '/login'],
    ['Create an account', '/registration'],
    ['My orders', '/user/purchase-history'],
    ['My wishlist', '/user/wishlist'],
  ] },
  { title: 'Sell on Vendo', links: [
    ['Become a seller', '/seller/pages/registration'],
    ['Seller sign in', '/seller/pages/login'],
    ['Seller guidelines', '/seller-policy'],
  ] },
  { title: 'Help & policies', links: [
    ['Support policy', '/support-policy'],
    ['Returns & refunds', '/return-policy'],
    ['Privacy policy', '/privacy-policy'],
    ['Terms & conditions', '/terms-conditions'],
  ] },
]

const socials = [
  ['Facebook', 'facebook'], ['Instagram', 'instagram'], ['TikTok', 'tiktok'],
  ['X', 'x'], ['YouTube', 'youtube'], ['LinkedIn', 'linkedin'],
]

export default function Footer() {
  return (
    <footer className="mt-16 bg-[#171923] text-white">
      <div className="mx-auto max-w-[1280px] px-4 pt-12 pb-9">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Link to="/" aria-label="Vendo home" className="inline-flex">
              <VendoLogo light showTagline />
            </Link>
            <p className="mt-5 text-sm leading-7 text-slate-300">
              Discover great products, shop trusted independent businesses and find what you need — all in one place.
            </p>
            <p className="mt-3 text-xs leading-6 text-slate-400">
              Vendo brings customers and businesses together with simple, convenient online shopping.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4">
            {columns.map(column => (
              <nav key={column.title} aria-label={column.title}>
                <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white">{column.title}</h2>
                <ul className="space-y-3">
                  {column.links.map(([label, path]) => (
                    <li key={path}>
                      <Link to={path} className="text-sm text-slate-300 transition-colors hover:text-white">{label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Stay connected with Vendo</p>
            <p className="mt-1 text-xs text-slate-400">Our social channels will be added soon.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {socials.map(([label, key]) => (
              <a key={key} href="#" aria-label={label} title={label}
                onClick={event => event.preventDefault()}
                className="rounded-full border border-white/15 px-3 py-2 text-xs text-slate-300 transition-colors hover:border-white/50 hover:text-white">
                {label}
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 bg-black/20">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Vendo. All rights reserved.</span>
          <span>Everything you need in one place.</span>
        </div>
      </div>
    </footer>
  )
}
