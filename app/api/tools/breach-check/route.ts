import { NextRequest, NextResponse } from 'next/server'

interface BreachResult {
  email: string
  breached: boolean
  breaches: Array<{
    name: string
    domain: string
    breachDate: string
    description: string
    dataClasses: string[]
    isVerified: boolean
    isFabricated: boolean
    isSensitive: boolean
    isRetired: boolean
    isSpamList: boolean
  }>
  summary: {
    totalBreaches: number
    sensitiveBreaches: number
    lastBreachDate?: string
    mostRecentBreach?: string
  }
}

// Mock breach database (in a real app, this would be a proper database or API)
const mockBreaches = [
  {
    name: 'LinkedIn',
    domain: 'linkedin.com',
    breachDate: '2012-05-05',
    description: 'In May 2012, LinkedIn suffered a data breach that exposed 6.5 million user passwords.',
    dataClasses: ['email', 'password'],
    isVerified: true,
    isFabricated: false,
    isSensitive: false,
    isRetired: false,
    isSpamList: false
  },
  {
    name: 'Yahoo',
    domain: 'yahoo.com',
    breachDate: '2013-08-28',
    description: 'Yahoo suffered a data breach in 2013 that affected 3 billion user accounts.',
    dataClasses: ['email', 'password', 'name', 'phone', 'dob'],
    isVerified: true,
    isFabricated: false,
    isSensitive: true,
    isRetired: false,
    isSpamList: false
  },
  {
    name: 'Adobe',
    domain: 'adobe.com',
    breachDate: '2013-10-04',
    description: 'Adobe suffered a major data breach in 2013 that exposed 153 million user accounts.',
    dataClasses: ['email', 'password', 'name', 'phone'],
    isVerified: true,
    isFabricated: false,
    isSensitive: false,
    isRetired: false,
    isSpamList: false
  },
  {
    name: 'MySpace',
    domain: 'myspace.com',
    breachDate: '2016-05-31',
    description: 'MySpace suffered a data breach in 2016 affecting 360 million accounts.',
    dataClasses: ['email', 'password', 'name'],
    isVerified: true,
    isFabricated: false,
    isSensitive: false,
    isRetired: false,
    isSpamList: false
  }
]

function checkEmailBreaches(email: string): BreachResult {
  const emailDomain = email.split('@')[1]?.toLowerCase()
  const breaches = mockBreaches.filter(breach =>
    breach.domain === emailDomain ||
    Math.random() > 0.7 // Random breaches for demo purposes
  )

  const sensitiveBreaches = breaches.filter(b => b.isSensitive)
  const lastBreachDate = breaches.length > 0 ?
    breaches.reduce((latest, breach) =>
      new Date(breach.breachDate) > new Date(latest) ? breach.breachDate : latest,
      breaches[0].breachDate
    ) : undefined

  const mostRecentBreach = breaches.length > 0 ?
    breaches.reduce((latest, breach) =>
      new Date(breach.breachDate) > new Date(latest.breachDate) ? breach : latest
    ).name : undefined

  return {
    email,
    breached: breaches.length > 0,
    breaches,
    summary: {
      totalBreaches: breaches.length,
      sensitiveBreaches: sensitiveBreaches.length,
      lastBreachDate,
      mostRecentBreach
    }
  }
}

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email) && email.length <= 254
}

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email || typeof email !== 'string') {
      return NextResponse.json(
        { error: 'Email is required and must be a string' },
        { status: 400 }
      )
    }

    const trimmedEmail = email.trim().toLowerCase()

    if (!validateEmail(trimmedEmail)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    // Simulate API delay for realism
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000))

    const result = checkEmailBreaches(trimmedEmail)

    return NextResponse.json({
      success: true,
      result,
      recommendations: result.breached ? [
        'Change your password immediately',
        'Enable two-factor authentication',
        'Monitor your accounts for suspicious activity',
        'Use unique passwords for different services'
      ] : [
        'Continue practicing good security habits',
        'Use strong, unique passwords',
        'Enable two-factor authentication'
      ],
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Breach check API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to check for breaches',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Test endpoint with sample emails
export async function GET() {
  const testEmails = [
    'test@adobe.com',
    'user@yahoo.com',
    'safe@example.com',
    'compromised@linkedin.com'
  ]

  const results = testEmails.map(email => checkEmailBreaches(email))

  return NextResponse.json({
    success: true,
    testResults: results,
    usage: 'POST with { "email": "user@example.com" } to check a specific email',
    note: 'This is a mock implementation. In production, integrate with services like HaveIBeenPwned API.'
  })
}
