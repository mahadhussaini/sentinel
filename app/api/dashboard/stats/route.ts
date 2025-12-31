import { NextResponse } from 'next/server'

// Mock data for dashboard statistics
// In a real application, this would come from a database
const generateStats = () => {
  const baseStats = {
    threatsDetected: {
      value: Math.floor(Math.random() * 10) + 1,
      change: `+${Math.floor(Math.random() * 5) + 1} from yesterday`,
      changeType: 'increase' as const
    },
    activeMonitors: {
      value: 24 + Math.floor(Math.random() * 6),
      change: '100% uptime',
      changeType: 'neutral' as const
    },
    protectedUsers: {
      value: 1200 + Math.floor(Math.random() * 100),
      change: `+${Math.floor(Math.random() * 20) + 5} new today`,
      changeType: 'positive' as const
    },
    systemUptime: {
      value: '99.9%',
      change: '30 days',
      changeType: 'positive' as const
    },
    criticalAlerts: Math.floor(Math.random() * 3),
    totalAlerts: Math.floor(Math.random() * 15) + 5,
    responseTime: `${Math.floor(Math.random() * 100) + 50}ms`,
    lastScan: new Date(Date.now() - Math.random() * 3600000).toISOString() // Within last hour
  }

  return {
    ...baseStats,
    timestamp: new Date().toISOString()
  }
}

export async function GET() {
  try {
    const stats = generateStats()

    return NextResponse.json({
      success: true,
      data: stats
    })

  } catch (error) {
    console.error('Dashboard stats API error:', error)
    return NextResponse.json(
      {
        error: 'Failed to fetch dashboard statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
