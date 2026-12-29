import Container from '../components/common/Container'
import { Link } from 'react-router-dom'

export default function About() {
  return (
    <div className="bg-[#f7f8fb] py-10 md:py-16">
      <Container>
        <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-[#0757b8] to-[#078bd7] px-6 py-12 text-white md:px-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">About Vendo</p>
            <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight md:text-4xl">Everything you need in one place.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-blue-50">A marketplace built to make discovering products, supporting businesses and shopping online simpler.</p>
          </div>
          <div className="space-y-7 px-6 py-9 text-sm leading-7 text-slate-600 md:px-12">
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">A marketplace for everyone</h2>
              <p>Vendo brings independent sellers and customers together in one convenient online marketplace. Browse products across categories, explore individual shops, compare product details and prices, and place orders from wherever you are.</p>
            </section>
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">Built for businesses</h2>
              <p>Every approved seller can manage a shop on Vendo and may create a second shop for another brand or product line. Each shop has a shareable storefront link, giving business owners a simple way to introduce their products to customers.</p>
            </section>
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">Shopping made straightforward</h2>
              <p>Customers can explore listings, review product information, add items to a cart or use the buy-now flow, then choose an available delivery or collection option during checkout. Orders placed with cash on delivery are recorded for the seller to process.</p>
            </section>
            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-6">
              <Link to="/categories" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Explore products</Link>
              <Link to="/seller/pages/registration" className="rounded-lg border border-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">Start selling</Link>
            </div>
          </div>
        </div>
      </Container>
    </div>
  )
}
