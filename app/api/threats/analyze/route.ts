import { NextRequest, NextResponse } from 'next/server'
import { threatEngine } from '@/lib/threatDetection'

export async function POST(request: NextRequest) {
  try {
    const { logs } = await request.json()

    if (!logs || !Array.isArray(logs) || logs.length === 0) {
      return NextResponse.json(
        { error: 'Logs array is required and must contain at least one log entry' },
        { status: 400 }
      )
    }

    // Validate log entries
    for (const log of logs) {
      if (!log.action || typeof log.action !== 'string') {
        return NextResponse.json(
          { error: 'Each log entry must have an "action" field' },
          { status: 400 }
        )
      }
    }

    // Perform threat analysis
    const analysisResults = await threatEngine.getRealtimeAnalysis(logs)

    return NextResponse.json({
      success: true,
      analysis: analysisResults,
      summary: {
        totalAnalyzed: analysisResults.length,
        criticalThreats: analysisResults.filter(r => r.threat.severity === 'critical').length,
        highThreats: analysisResults.filter(r => r.threat.severity === 'high').length,
        mediumThreats: analysisResults.filter(r => r.threat.severity === 'medium').length,
        lowThreats: analysisResults.filter(r => r.threat.severity === 'low').length,
        highConfidence: analysisResults.filter(r => r.analysis.confidence >= 80).length
      },
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Threat analysis API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to analyze threats',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Generate sample logs for testing
export async function GET() {
  const sampleLogs = [
    {
      action: 'login_failed',
      ip: '203.45.67.89',
      user: 'admin',
      timestamp: new Date(Date.now() - 1000 * 60 * 30)
    },
    {
      action: 'file_access',
      details: 'Accessed confidential/reports.pdf',
      user: 'john.doe',
      ip: '192.168.1.105'
    },
    {
      action: 'network_traffic',
      size: 5000000,
      destination: 'unknown.server.com'
    },
    {
      action: 'email_received',
      sender: 'unknown@malicious.com',
      subject: 'URGENT: Account Verification Required',
      links: ['http://fake-bank.com/login']
    }
  ]

  return NextResponse.json({
    sampleLogs,
    usage: 'POST to /api/threats/analyze with logs array to analyze threats'
  })
}
