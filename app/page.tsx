import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import Hero from '@/components/Hero'
import WhatItIs from '@/components/WhatItIs'
import Cities from '@/components/Cities'
import WaitlistForm from '@/components/WaitlistForm'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <Hero />
      <WhatItIs />
      <Cities />
      <section id="waitlist" className="mx-auto max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-sm text-center">
          <h2 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">Join the list</h2>
          <p className="mt-2 text-sm text-muted">
            No spam, just a heads-up when there&apos;s a chess night near you — and first access to the free
            lessons.
          </p>
        </div>
        <div className="mt-8 flex justify-center">
          <WaitlistForm />
        </div>
      </section>
      <Footer />
    </div>
  )
}
