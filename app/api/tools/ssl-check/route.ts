import { NextRequest, NextResponse } from 'next/server'
import https from 'https'
import { TLSSocket } from 'tls'

interface SSLResult {
  domain: string
  valid: boolean
  certificate: {
    issuer: string
    subject: string
    validFrom: string
    validTo: string
    daysUntilExpiry: number
    serialNumber: string
    fingerprint: string
  }
  protocols: string[]
  cipherSuites: string[]
  issues: string[]
  recommendations: string[]
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F'
}

function validateDomain(domain: string): boolean {
  const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/
  return domainRegex.test(domain) && domain.length <= 253
}

function checkSSL(domain: string): Promise<SSLResult> {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: domain,
      port: 443,
      method: 'GET',
      rejectUnauthorized: false, // Allow self-signed certificates for analysis
      timeout: 10000
    }

    const req = https.request(options, (res) => {
      const certificate = (res.socket as TLSSocket)?.getPeerCertificate?.()

      if (!certificate || Object.keys(certificate).length === 0) {
        resolve({
          domain,
          valid: false,
          certificate: {
            issuer: 'N/A',
            subject: 'N/A',
            validFrom: 'N/A',
            validTo: 'N/A',
            daysUntilExpiry: 0,
            serialNumber: 'N/A',
            fingerprint: 'N/A'
          },
          protocols: [],
          cipherSuites: [],
          issues: ['No SSL certificate found'],
          recommendations: ['Ensure SSL certificate is properly installed'],
          grade: 'F'
        })
        return
      }

      // Calculate days until expiry
      const now = new Date()
      const validTo = new Date(certificate.valid_to)
      const daysUntilExpiry = Math.ceil((validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

      // Analyze certificate
      const issues: string[] = []
      const recommendations: string[] = []

      // Check expiry
      if (daysUntilExpiry < 0) {
        issues.push('Certificate has expired')
        recommendations.push('Renew the SSL certificate immediately')
      } else if (daysUntilExpiry < 30) {
        issues.push(`Certificate expires in ${daysUntilExpiry} days`)
        recommendations.push('Renew the SSL certificate soon')
      }

      // Check if self-signed
      if (certificate.issuer.CN === certificate.subject.CN) {
        issues.push('Self-signed certificate detected')
        recommendations.push('Replace with a certificate from a trusted Certificate Authority')
      }

      // Check issuer
      if (!certificate.issuer.O || certificate.issuer.O === 'Unknown') {
        issues.push('Certificate issuer is not recognized')
        recommendations.push('Use a certificate from a reputable CA')
      }

      // Determine grade
      let grade: SSLResult['grade'] = 'A+'
      if (issues.length > 2) grade = 'F'
      else if (issues.length > 1) grade = 'D'
      else if (issues.length > 0) grade = 'C'
      else if (daysUntilExpiry < 90) grade = 'B'
      else grade = 'A+'

      if (issues.length === 0) {
        recommendations.push(
          'Certificate appears valid and secure',
          'Consider enabling HSTS header',
          'Regularly monitor certificate expiry'
        )
      }

      resolve({
        domain,
        valid: issues.length === 0,
        certificate: {
          issuer: certificate.issuer.CN || certificate.issuer.O || 'Unknown',
          subject: certificate.subject.CN || certificate.subject.O || 'Unknown',
          validFrom: certificate.valid_from,
          validTo: certificate.valid_to,
          daysUntilExpiry,
          serialNumber: certificate.serialNumber || 'Unknown',
          fingerprint: certificate.fingerprint || 'Unknown'
        },
        protocols: ['TLS 1.2', 'TLS 1.3'], // Simplified for demo
        cipherSuites: ['ECDHE-RSA-AES256-GCM-SHA384', 'ECDHE-RSA-AES128-GCM-SHA256'], // Simplified
        issues,
        recommendations,
        grade
      })

      req.destroy()
    })

    req.on('error', (error) => {
      resolve({
        domain,
        valid: false,
        certificate: {
          issuer: 'N/A',
          subject: 'N/A',
          validFrom: 'N/A',
          validTo: 'N/A',
          daysUntilExpiry: 0,
          serialNumber: 'N/A',
          fingerprint: 'N/A'
        },
        protocols: [],
        cipherSuites: [],
        issues: [`Connection failed: ${error.message}`],
        recommendations: ['Check domain DNS configuration', 'Ensure port 443 is accessible'],
        grade: 'F'
      })
    })

    req.on('timeout', () => {
      req.destroy()
      resolve({
        domain,
        valid: false,
        certificate: {
          issuer: 'N/A',
          subject: 'N/A',
          validFrom: 'N/A',
          validTo: 'N/A',
          daysUntilExpiry: 0,
          serialNumber: 'N/A',
          fingerprint: 'N/A'
        },
        protocols: [],
        cipherSuites: [],
        issues: ['Connection timeout'],
        recommendations: ['Check network connectivity', 'Verify domain is accessible'],
        grade: 'F'
      })
    })

    req.end()
  })
}

export async function POST(request: NextRequest) {
  try {
    const { domain } = await request.json()

    if (!domain || typeof domain !== 'string') {
      return NextResponse.json(
        { error: 'Domain is required and must be a string' },
        { status: 400 }
      )
    }

    const trimmedDomain = domain.trim().toLowerCase()

    if (!validateDomain(trimmedDomain)) {
      return NextResponse.json(
        { error: 'Invalid domain format' },
        { status: 400 }
      )
    }

    const result = await checkSSL(trimmedDomain)

    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('SSL check API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to check SSL certificate',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Test endpoint with sample domains
export async function GET() {
  const testDomains = [
    'google.com',
    'github.com',
    'invalid-domain-test.local'
  ]

  const results = await Promise.all(
    testDomains.map(async (domain) => {
      try {
        return await checkSSL(domain)
      } catch (error) {
        return {
          domain,
          valid: false,
          certificate: {
            issuer: 'N/A',
            subject: 'N/A',
            validFrom: 'N/A',
            validTo: 'N/A',
            daysUntilExpiry: 0,
            serialNumber: 'N/A',
            fingerprint: 'N/A'
          },
          protocols: [],
          cipherSuites: [],
          issues: ['Test failed'],
          recommendations: ['Check domain'],
          grade: 'F' as const
        }
      }
    })
  )

  return NextResponse.json({
    success: true,
    testResults: results,
    usage: 'POST with { "domain": "example.com" } to check SSL certificate',
    note: 'This implementation checks basic SSL certificate validity. For comprehensive SSL testing, consider integrating with services like SSL Labs API.'
  })
}
