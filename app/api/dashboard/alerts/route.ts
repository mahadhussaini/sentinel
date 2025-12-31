import { NextResponse } from 'next/server'

// Mock threat alerts data
const generateAlerts = () => {
  const alertTypes = [
    { type: 'phishing', severity: 'high', title: 'Suspicious Email Detected', description: 'Phishing email from unknown@malicious.com' },
    { type: 'bruteforce', severity: 'critical', title: 'Brute Force Attack', description: 'Multiple failed login attempts from IP 203.45.67.89' },
    { type: 'malware', severity: 'high', title: 'Malicious File Upload', description: 'Potentially infected file uploaded to server' },
    { type: 'anomaly', severity: 'medium', title: 'Unusual Network Traffic', description: 'Abnormal data transfer detected' },
    { type: 'suspicious_login', severity: 'medium', title: 'Login from New Location', description: 'User logged in from unrecognized IP' },
    { type: 'data_exfiltration', severity: 'critical', title: 'Data Exfiltration Attempt', description: 'Large file transfer to external server' }
  ]

  const alerts = []
  const numAlerts = Math.floor(Math.random() * 8) + 3 // 3-10 alerts

  for (let i = 0; i < numAlerts; i++) {
    const alertType = alertTypes[Math.floor(Math.random() * alertTypes.length)]
    const timeOffset = Math.random() * 24 * 60 * 60 * 1000 // Within last 24 hours

    alerts.push({
      id: `alert_${Date.now()}_${i}`,
      type: alertType.type,
      severity: alertType.severity,
      title: alertType.title,
      description: alertType.description,
      source: ['192.168.1.100', '10.0.0.50', '172.16.0.25'][Math.floor(Math.random() * 3)],
      timestamp: new Date(Date.now() - timeOffset).toISOString(),
      status: ['active', 'investigating', 'resolved'][Math.floor(Math.random() * 3)],
      riskScore: Math.floor(Math.random() * 100) + 1
    })
  }

  // Sort by timestamp (newest first)
  alerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return alerts
}

export async function GET() {
  try {
    const alerts = generateAlerts()

    // Support filtering by status via query params
    const url = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000')
    const status = url.searchParams.get('status')
    const severity = url.searchParams.get('severity')
    const limit = parseInt(url.searchParams.get('limit') || '50')

    let filteredAlerts = alerts

    if (status) {
      filteredAlerts = filteredAlerts.filter(alert => alert.status === status)
    }

    if (severity) {
      filteredAlerts = filteredAlerts.filter(alert => alert.severity === severity)
    }

    filteredAlerts = filteredAlerts.slice(0, limit)

    return NextResponse.json({
      success: true,
      data: filteredAlerts,
      summary: {
        total: alerts.length,
        critical: alerts.filter(a => a.severity === 'critical').length,
        high: alerts.filter(a => a.severity === 'high').length,
        medium: alerts.filter(a => a.severity === 'medium').length,
        low: alerts.filter(a => a.severity === 'low').length,
        active: alerts.filter(a => a.status === 'active').length
      },
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Dashboard alerts API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to fetch alerts',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
