import dotenv from 'dotenv'

// Load environment variables (server-side only)
if (typeof window === 'undefined' && process.env.NODE_ENV !== 'production') {
  dotenv.config()
}

// Configuration interface
export interface AppConfig {
  openai: {
    apiKey: string
    model: string
    maxTokens: number
    temperature: number
  }
  app: {
    environment: 'development' | 'production' | 'test'
    isDevelopment: boolean
    isProduction: boolean
  }
}

// Validate required environment variables (server-side only)
function validateEnvironment(): void {
  // Skip validation on client side
  if (typeof window !== 'undefined') return

  const requiredVars = ['OPENAI_API_KEY']

  const missingVars = requiredVars.filter(varName => !process.env[varName])

  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:')
    missingVars.forEach(varName => {
      console.error(`   - ${varName}`)
    })
    console.error('\nPlease create a .env file based on .env.example')
    process.exit(1)
  }
}

// Load and validate configuration
function loadConfig(): AppConfig {
  validateEnvironment()

  return {
    openai: {
      apiKey: process.env.OPENAI_API_KEY!,
      model: process.env.OPENAI_MODEL || 'gpt-4.1-nano',
      maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '1000'),
      temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.7')
    },
    app: {
      environment: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
      isDevelopment: process.env.NODE_ENV !== 'production',
      isProduction: process.env.NODE_ENV === 'production'
    }
  }
}

// Export configuration
export const config = loadConfig()

// Helper functions
export function isOpenAIConfigured(): boolean {
  return !!(config.openai.apiKey && config.openai.apiKey !== 'your_openai_api_key_here')
}

export function getOpenAIModel(): string {
  return config.openai.model
}

export function getOpenAIMaxTokens(): number {
  return config.openai.maxTokens
}

export function getOpenAITemperature(): number {
  return config.openai.temperature
}
