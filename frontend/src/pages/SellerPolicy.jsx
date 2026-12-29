import Container from '../components/common/Container'
import { Link } from 'react-router-dom'

const sections = [
  ['Seller eligibility', 'Sellers must provide accurate registration details and maintain an active, accessible contact email. Vendo may request additional information to verify a business before approving its shop.'],
  ['Product listings', 'List only genuine products or services that you are authorised to sell. Product titles, descriptions, photos, prices, stock quantities and condition must be accurate and kept up to date. Do not upload misleading, unlawful, counterfeit or prohibited listings.'],
  ['Shop management', 'An approved seller may operate up to two shops. Each shop should have a distinct, appropriate name and its own accurate catalogue. Keep shop information and delivery settings current.'],
  ['Orders and fulfilment', 'Review new orders promptly, confirm stock availability and communicate clearly with customers. Honour the selected delivery or pickup method and the price shown at checkout. Update order status accurately and do not mark an order fulfilled before it has been handed over.'],
  ['Customer information', 'Use customer information only to process and fulfil the relevant order or respond to the customer. Keep personal information confidential and do not use it for unrelated marketing or share it with unauthorised parties.'],
  ['Pricing, fees and disputes', 'Display prices in Nigerian naira where applicable and include accurate delivery charges. Resolve customer complaints fairly and cooperate with Vendo when an order, return or refund is disputed.'],
  ['Enforcement', 'Vendo may remove listings, restrict shop visibility, suspend accounts or take other appropriate action when sellers breach these rules or create risk for customers or the marketplace.'],
]
export default function SellerPolicy() {
  return (
    <div className="bg-[#f7f8fb] py-10">
      <Container>
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-10">
          <nav className="mb-6 text-xs text-slate-400"><Link to="/" className="hover:text-blue-600">Home</Link> / Seller guidelines</nav>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600">Seller zone</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Seller Guidelines</h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">These guidelines help keep Vendo useful, trustworthy and fair for buyers and sellers. By operating a shop on Vendo, you agree to follow these requirements.</p>
          <div className="mt-8 space-y-7">
            {sections.map(([title, body]) => <section key={title}><h2 className="mb-2 text-lg font-semibold text-slate-900">{title}</h2><p className="text-sm leading-7 text-slate-600">{body}</p></section>)}
          </div>
          <p className="mt-8 border-t border-slate-100 pt-5 text-xs leading-6 text-slate-400">These guidelines are operational marketplace rules and do not replace applicable laws or any additional terms presented during seller onboarding.</p>
        </div>
      </Container>
    </div>
  )
}
