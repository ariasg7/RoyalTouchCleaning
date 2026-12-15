import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { calculateQuote } from '@/lib/pricing'

const resend = new Resend(process.env.RESEND_API_KEY)

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const type = String(body.type ?? '').trim()
    const date = String(body.date ?? '').trim()
    const name = String(body.name ?? '').trim()
    const phone = String(body.phone ?? '').trim()
    const email = String(body.email ?? '').trim()

    if (!type || !date || !name || !phone || !email) {
      return NextResponse.json({ error: 'Please fill out all required fields.' }, { status: 400 })
    }

    const cleanBeds = Math.max(0, Math.min(20, Number(body.beds) || 0))
    const cleanBaths = Math.max(1, Math.min(20, Number(body.baths) || 1))
    const estimate = calculateQuote(type, cleanBeds, cleanBaths)

    const ownerEmail = process.env.OWNER_EMAIL
    if (!process.env.RESEND_API_KEY || !ownerEmail) {
      return NextResponse.json({ error: 'Email service is not configured on the server.' }, { status: 500 })
    }

    const fromAddress = process.env.FROM_EMAIL || 'Royal Touch Cleaning <onboarding@resend.dev>'
    const safeName = escapeHtml(name)
    const safePhone = escapeHtml(phone)
    const safeEmail = escapeHtml(email)
    const safeType = escapeHtml(type)
    const safeDate = escapeHtml(date)

    const ownerSend = resend.emails.send({
      from: fromAddress,
      to: ownerEmail,
      replyTo: email,
      subject: `New Quote Request: ${name} — $${estimate.total} (${type})`,
      html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #111;">
          <h2>New Royal Touch Cleaning Quote Request</h2>
          <p><strong>Client:</strong> ${safeName}</p>
          <p><strong>Phone:</strong> <a href="tel:${safePhone}">${safePhone}</a></p>
          <p><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
          <hr />
          <p><strong>Property Type:</strong> ${safeType}</p>
          <p><strong>Size:</strong> ${cleanBeds} Bed · ${cleanBaths} Bath</p>
          <p><strong>Preferred Date:</strong> ${safeDate}</p>
          <p style="font-size: 18px;"><strong>Estimated Quote: $${estimate.total}</strong></p>
        </div>
      `,
    })

    const customerSend = resend.emails.send({
      from: fromAddress,
      to: email,
      replyTo: ownerEmail,
      subject: `Your Royal Touch Cleaning Estimate — $${estimate.total}`,
      html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #111;">
          <h2>Thank you, ${safeName}!</h2>
          <p>We received your cleaning quote request and will reach out shortly to confirm your appointment.</p>
          <div style="background: #f8f6f0; padding: 16px; border-radius: 12px; margin: 20px 0;">
            <p style="margin: 0 0 8px;"><strong>Service:</strong> ${safeType} Cleaning</p>
            <p style="margin: 0 0 8px;"><strong>Size:</strong> ${cleanBeds} Bed · ${cleanBaths} Bath</p>
            <p style="margin: 0 0 8px;"><strong>Preferred Date:</strong> ${safeDate}</p>
            <p style="margin: 12px 0 0; font-size: 20px;"><strong>Estimated Total: $${estimate.total}</strong></p>
          </div>
          <p style="font-size: 13px; color: #555;">
            Final pricing may adjust slightly based on property condition or add-ons. Reply to this email if you need any changes.
          </p>
        </div>
      `,
    })

    const [ownerResult, customerResult] = await Promise.all([ownerSend, customerSend])

    if (ownerResult.error || customerResult.error) {
      console.error('Resend error:', ownerResult.error || customerResult.error)
      return NextResponse.json({ error: 'Failed to send quote email.' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, total: estimate.total })
  } catch (err) {
    console.error('Quote API error:', err)
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 })
  }
}