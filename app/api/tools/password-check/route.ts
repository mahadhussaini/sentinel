import { NextRequest, NextResponse } from 'next/server'

interface PasswordAnalysis {
  score: number // 0-100
  strength: 'very_weak' | 'weak' | 'fair' | 'good' | 'strong'
  feedback: string[]
  suggestions: string[]
  details: {
    length: number
    hasLowercase: boolean
    hasUppercase: boolean
    hasNumbers: boolean
    hasSpecialChars: boolean
    commonPatterns: string[]
    estimatedCrackTime: string
  }
}

function analyzePassword(password: string): PasswordAnalysis {
  let score = 0
  const feedback: string[] = []
  const suggestions: string[] = []
  const details = {
    length: password.length,
    hasLowercase: /[a-z]/.test(password),
    hasUppercase: /[A-Z]/.test(password),
    hasNumbers: /\d/.test(password),
    hasSpecialChars: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    commonPatterns: [] as string[],
    estimatedCrackTime: ''
  }

  // Length check
  if (details.length < 8) {
    feedback.push('Password is too short')
    suggestions.push('Use at least 8 characters')
  } else if (details.length >= 12) {
    score += 20
  } else {
    score += 10
  }

  // Character variety
  if (details.hasLowercase) score += 15
  else {
    feedback.push('Add lowercase letters')
    suggestions.push('Include lowercase letters (a-z)')
  }

  if (details.hasUppercase) score += 15
  else {
    feedback.push('Add uppercase letters')
    suggestions.push('Include uppercase letters (A-Z)')
  }

  if (details.hasNumbers) score += 15
  else {
    feedback.push('Add numbers')
    suggestions.push('Include numbers (0-9)')
  }

  if (details.hasSpecialChars) score += 15
  else {
    feedback.push('Add special characters')
    suggestions.push('Include special characters (!@#$%^&*)')
  }

  // Common patterns check
  const commonPatterns = [
    { pattern: /(.)\1{2,}/, name: 'Repeated characters' },
    { pattern: /123|234|345|456|567|678|789|890/, name: 'Sequential numbers' },
    { pattern: /abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz/, name: 'Sequential letters' },
    { pattern: /qwerty|asdf|zxcv|password|admin|root|user/, name: 'Common words' }
  ]

  commonPatterns.forEach(({ pattern, name }) => {
    if (pattern.test(password.toLowerCase())) {
      details.commonPatterns.push(name)
      score -= 10
      feedback.push(`Contains ${name.toLowerCase()}`)
    }
  })

  // Dictionary words check (simplified)
  const commonWords = ['password', 'admin', 'root', 'user', 'guest', 'test', 'demo', 'login']
  if (commonWords.some(word => password.toLowerCase().includes(word))) {
    details.commonPatterns.push('Dictionary word')
    score -= 15
    feedback.push('Contains common dictionary words')
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score))

  // Determine strength
  let strength: PasswordAnalysis['strength']
  if (score >= 80) strength = 'strong'
  else if (score >= 60) strength = 'good'
  else if (score >= 40) strength = 'fair'
  else if (score >= 20) strength = 'weak'
  else strength = 'very_weak'

  // Estimate crack time (simplified)
  const crackTimeEstimates = {
    very_weak: 'Instantly',
    weak: 'A few seconds',
    fair: 'A few hours',
    good: 'Several days',
    strong: 'Years to centuries'
  }
  details.estimatedCrackTime = crackTimeEstimates[strength]

  // Add general suggestions if needed
  if (suggestions.length === 0) {
    suggestions.push(
      'Use a passphrase instead of a password',
      'Consider using a password manager',
      'Enable two-factor authentication'
    )
  }

  return {
    score,
    strength,
    feedback,
    suggestions: suggestions.slice(0, 3), // Limit to 3 suggestions
    details
  }
}

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json()

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { error: 'Password is required and must be a string' },
        { status: 400 }
      )
    }

    if (password.length > 1000) {
      return NextResponse.json(
        { error: 'Password is too long (maximum 1000 characters)' },
        { status: 400 }
      )
    }

    const analysis = analyzePassword(password)

    return NextResponse.json({
      success: true,
      analysis,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Password check API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to analyze password',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Test endpoint with sample passwords
export async function GET() {
  const testPasswords = [
    'password',
    'Password123',
    'MySecurePass123!',
    'Tr0ub4dor&3',
    'aA1!bB2@cC3#dD4$'
  ]

  const results = testPasswords.map(password => ({
    password: password.replace(/./g, '*'), // Mask the password
    analysis: analyzePassword(password)
  }))

  return NextResponse.json({
    success: true,
    testResults: results,
    usage: 'POST with { "password": "yourpassword" } to analyze a specific password'
  })
}
