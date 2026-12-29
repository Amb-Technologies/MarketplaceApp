import { useState } from 'react'
import Container from '../components/common/Container'
import Breadcrumb from '../components/common/Breadcrumb'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', query: '' })
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', message: '' })

  const handleChange = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }))

  const handleSubmit = async event => {
    event.preventDefault()
    setFeedback({ type: '', message: '' })
    if (!form.name.trim() || !form.email.trim() || !form.query.trim()) {
      setFeedback({ type: 'error', message: 'Please enter your name, email address and message.' })
      return
    }
    setSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/contact/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'We could not submit your message. Please try again.')
      setForm({ name: '', email: '', query: '' })
      setFeedback({ type: 'success', message: 'Thank you. Your message has been received by the Vendo support team.' })
    } catch (error) {
      setFeedback({ type: 'error', message: error.message || 'Something went wrong. Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-[#f7f8fb] py-8 md:py-12">
      <Container>
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">Contact Vendo</h1>
          <Breadcrumb items={[{ label: 'Contact Us' }]} />
        </div>
        <div className="mx-auto grid max-w-5xl gap-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-[0.9fr_1.1fr] md:p-9">
          <div className="rounded-xl bg-[#eff6ff] p-6 md:p-7">
            <span className="text-xs font-bold uppercase tracking-widest text-blue-700">We’re here to help</span>
            <h2 className="mt-3 text-2xl font-bold leading-tight text-slate-900">How can we help you today?</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Have a question about an order, a shop, selling on Vendo or using the marketplace? Send our team a message and we’ll follow up using the email address you provide.
            </p>
            <div className="mt-7 rounded-lg border border-blue-100 bg-white p-4">
              <p className="text-sm font-semibold text-slate-800">Marketplace support</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Please include enough detail for us to understand your request. Do not send passwords or payment card information.</p>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-700">Your name</label>
              <input id="contact-name" name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={handleChange}
                placeholder="Enter your name" className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            </div>
            <div>
              <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-slate-700">Email address</label>
              <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={160} value={form.email} onChange={handleChange}
                placeholder="you@example.com" className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            </div>
            <div>
              <label htmlFor="contact-query" className="mb-1.5 block text-sm font-medium text-slate-700">How can we help?</label>
              <textarea id="contact-query" name="query" required maxLength={4000} rows={6} value={form.query} onChange={handleChange}
                placeholder="Write your message here..." className="w-full resize-y rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            </div>
            {feedback.message && <p role="status" className={`rounded-lg px-4 py-3 text-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{feedback.message}</p>}
            <button type="submit" disabled={submitting} className="w-full rounded-lg bg-[#0878e8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Sending message…' : 'Send message'}
            </button>
            <p className="text-xs text-slate-400">Your message is saved securely for the Vendo support team to review.</p>
          </form>
        </div>
      </Container>
    </div>
  )
}
