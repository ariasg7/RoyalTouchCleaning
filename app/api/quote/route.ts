import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { calculateQuote } from '@/lib/pricing'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function toTelHref(phone: string) {
  const cleaned = phone.trim().replace(/(?!^\+)[^\d]/g, '')
  return cleaned || phone.trim()
}

function buildEmailShell(options: {
  eyebrow: string
  heading: string
  introHtml: string
  rows: Array<{ label: string; value: string }>
  totalLabel: string
  totalValue: string
  footerNoteHtml: string
  logoUrl?: string
}) {
  const {
    eyebrow,
    heading,
    introHtml,
    rows,
    totalLabel,
    totalValue,
    footerNoteHtml,
    logoUrl,
  } = options

  const detailRowsHtml = rows
    .map(
      (row) => `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #ece6d8; color: #666666; font-size: 14px;">
            ${row.label}
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #ece6d8; color: #161822; font-size: 14px; font-weight: 600; text-align: right;">
            ${row.value}
          </td>
        </tr>
      `
    )
    .join('')

  const logoBlockHtml = logoUrl
    ? `
      <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #ece6d8; text-align: center;">
        <img
          src="${escapeHtml(logoUrl)}"
          alt="Royal Touch Cleaning Services"
          width="148"
          style="display: inline-block; max-width: 150px; height: auto; border: 0; border-radius: 8px;"
        />
      </div>
    `
    : ''

  return `
    <div style="margin: 0; padding: 24px 12px; background-color: #f3f1ec; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #161822;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; background-color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #e5dfd2; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);">
              <tr>
                <td style="background-color: #0d1326; padding: 26px 28px; text-align: center; border-bottom: 3px solid #d4af37;">
                  <div style="font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #e5c454; margin-bottom: 6px;">
                    ${eyebrow}
                  </div>
                  <div style="font-family: Georgia, 'Times New Roman', serif; font-size: 24px; font-weight: 700; color: #ffffff; line-height: 1.25;">
                    Royal Touch Cleaning
                  </div>
                </td>
              </tr>

              <tr>
                <td style="padding: 28px;">
                  <h1 style="margin: 0 0 10px; font-family: Georgia, 'Times New Roman', serif; font-size: 24px; font-weight: 700; color: #161822; line-height: 1.3;">
                    ${heading}
                  </h1>
                  <p style="margin: 0 0 22px; font-size: 15px; line-height: 1.6; color: #444955;">
                    ${introHtml}
                  </p>

                  <div style="background-color: #faf7f0; border: 1px solid #ece3ce; border-radius: 14px; padding: 18px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      ${detailRowsHtml}
                      <tr>
                        <td style="padding-top: 14px; font-size: 15px; font-weight: 700; color: #0d1326;">
                          ${totalLabel}
                        </td>
                        <td style="padding-top: 14px; font-family: Georgia, 'Times New Roman', serif; font-size: 22px; font-weight: 700; color: #9c7612; text-align: right;">
                          ${totalValue}
                        </td>
                      </tr>
                    </table>
                  </div>

                  <p style="margin: 18px 0 0; font-size: 12.5px; line-height: 1.55; color: #6b7280;">
                    ${footerNoteHtml}
                  </p>

                  ${logoBlockHtml}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim()
    const ownerEmail = process.env.OWNER_EMAIL?.trim()

    if (!apiKey || !ownerEmail) {
      return NextResponse.json(
        { error: 'Email service is not configured on the server.' },
        { status: 500 }
      )
    }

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

    const resend = new Resend(apiKey)
    const fromAddress =
      process.env.FROM_EMAIL?.trim() || 'Royal Touch Cleaning <onboarding@resend.dev>'
    const logoUrl =
      process.env.QUOTE_LOGO_URL?.trim() ||
      'https://raw.githubusercontent.com/ariasg7/RoyalTouchCleaning/refs/heads/main/public/img/RoyalTouchCleaning_social.png'

    const safeName = escapeHtml(name)
    const safePhone = escapeHtml(phone)
    const safeTelHref = escapeHtml(toTelHref(phone))
    const safeEmail = escapeHtml(email)
    const safeType = escapeHtml(type)
    const safeDate = escapeHtml(date)
    const formattedTotal = `$${estimate.total}`

    const ownerHtml = buildEmailShell({
      eyebrow: 'New Lead Alert',
      heading: `Quote Request from ${safeName}`,
      introHtml: 'A new client submitted a quote request on your website.',
      rows: [
        { label: 'Client', value: safeName },
        {
          label: 'Phone',
          value: `<a href="tel:${safeTelHref}" style="color: #0d1326; text-decoration: none;">${safePhone}</a>`,
        },
        {
          label: 'Email',
          value: `<a href="mailto:${safeEmail}" style="color: #0d1326; text-decoration: none;">${safeEmail}</a>`,
        },
        { label: 'Property Type', value: safeType },
        { label: 'Size', value: `${cleanBeds} Bed · ${cleanBaths} Bath` },
        { label: 'Preferred Date', value: safeDate },
      ],
      totalLabel: 'Estimated Quote',
      totalValue: formattedTotal,
      footerNoteHtml: 'Reply directly to this email to reach the client.',
      logoUrl,
    })

    const customerHtml = buildEmailShell({
      eyebrow: 'Tailored Cleaning Quote',
      heading: `Thank you, ${safeName}!`,
      introHtml:
        'We received your cleaning quote request and will reach out shortly to confirm your appointment details.',
      rows: [
        { label: 'Service', value: `${safeType} Cleaning` },
        { label: 'Size', value: `${cleanBeds} Bed · ${cleanBaths} Bath` },
        { label: 'Preferred Date', value: safeDate },
      ],
      totalLabel: 'Estimated Total',
      totalValue: formattedTotal,
      footerNoteHtml:
        'Final pricing may adjust slightly based on property condition or requested add-ons. Simply reply to this email if you need any changes.',
      logoUrl,
    })

    const ownerSend = resend.emails.send({
      from: fromAddress,
      to: ownerEmail,
      replyTo: email,
      subject: `New Quote Request: ${name} — ${formattedTotal} (${type})`,
      html: ownerHtml,
    })

    const customerSend = resend.emails.send({
      from: fromAddress,
      to: email,
      replyTo: ownerEmail,
      subject: `Your Royal Touch Cleaning Estimate — ${formattedTotal}`,
      html: customerHtml,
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